import android.app.UiAutomation;
import android.graphics.Rect;
import android.net.LocalServerSocket;
import android.net.LocalSocket;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.KeyCharacterMap;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Runs on the device as the shell user, started by scripts/android-ui.mjs. It keeps one
 * UiAutomation connection open, because `uiautomator dump` spends seconds on a new process and
 * connection each time. It reads one JSON request per line and answers with one JSON line.
 */
public final class Driver {
  private static final long POLL_MS = 50;
  private static final long QUIT_AFTER_IDLE_MS = 10 * 60 * 1000;
  /** How long `ls` waits for the last input to change the screen, before it reads it as it is. */
  private static final long REACTION_MS = 5000;
  private static UiAutomation ui;
  private static long lastInput;
  /** What was on screen before the last input, until a read shows the result. */
  private static String beforeInput;

  public static void main(String[] args) throws Exception {
    String version = args[0];
    // Android's own uiautomator.jar opens the connection; there is no public API for the shell user.
    Class<?> type = Class.forName("com.android.uiautomator.core.UiAutomationShellWrapper");
    Object wrapper = type.getConstructor().newInstance();
    type.getMethod("connect").invoke(wrapper);
    ui = (UiAutomation) type.getMethod("getUiAutomation").invoke(wrapper);

    final long[] lastUse = {SystemClock.uptimeMillis()};
    Thread idle = new Thread(() -> {
      while (SystemClock.uptimeMillis() - lastUse[0] < QUIT_AFTER_IDLE_MS) SystemClock.sleep(5000);
      System.exit(0);
    });
    idle.setDaemon(true);
    idle.start();

    LocalServerSocket server = new LocalServerSocket("mireqo-ui");
    while (true) {
      try (LocalSocket client = server.accept()) {
        BufferedReader in =
            new BufferedReader(new InputStreamReader(client.getInputStream(), StandardCharsets.UTF_8));
        OutputStream out = client.getOutputStream();
        for (String line; (line = in.readLine()) != null; ) {
          lastUse[0] = SystemClock.uptimeMillis();
          JSONObject request = new JSONObject(line);
          JSONObject reply = new JSONObject().put("version", version);
          boolean stop = request.getString("op").equals("stop");
          try {
            if (!stop) run(request, reply);
          } catch (NotYet e) {
            reply.put("error", e.getMessage()).put("retry", true);
          } catch (Exception e) {
            reply.put("error", e.getMessage() == null ? e.toString() : e.getMessage());
          }
          out.write((reply + "\n").getBytes(StandardCharsets.UTF_8));
          out.flush();
          if (stop) System.exit(0);
        }
      } catch (java.io.IOException e) {
        // The client went away; wait for the next one.
      }
    }
  }

  private static void run(JSONObject request, JSONObject reply) throws Exception {
    long timeout = request.optLong("timeout", 10_000);
    switch (request.getString("op")) {
      case "ping":
        return;
      case "ls":
        settle();
        List<Item> shown = items();
        // Right after connecting, and while a window opens, there is nothing to read yet.
        for (long end = SystemClock.uptimeMillis() + timeout; shown.isEmpty(); shown = items()) {
          if (SystemClock.uptimeMillis() > end) throw new NotYet("nothing labelled on screen");
          SystemClock.sleep(POLL_MS);
        }
        JSONArray nodes = new JSONArray();
        for (Item item : shown) nodes.put(item.json());
        reply.put("nodes", nodes);
        return;
      case "wait":
        find(request.getString("text"), timeout, false);
        return;
      case "gone":
        String gone = request.getString("text");
        for (long limit = SystemClock.uptimeMillis() + timeout; ; SystemClock.sleep(POLL_MS)) {
          List<Item> left = items();
          // A screen that cannot be read does not show that the text is gone.
          if (!left.isEmpty() && match(left, gone, false) == null) return;
          if (SystemClock.uptimeMillis() > limit)
            throw new NotYet(
                left.isEmpty() ? "nothing labelled on screen" : "still shown: " + gone);
        }
      case "tap":
        Rect at = still(request.getString("text"), timeout);
        swipe(at.centerX(), at.centerY(), at.centerX(), at.centerY(), 50);
        return;
      case "tapxy":
        int x = request.getInt("x"), y = request.getInt("y");
        swipe(x, y, x, y, 50);
        return;
      case "swipe":
        swipe(request.getInt("x"), request.getInt("y"), request.getInt("x2"),
            request.getInt("y2"), request.getInt("ms"));
        return;
      case "type":
        String text = request.getString("text");
        KeyEvent[] keys =
            KeyCharacterMap.load(KeyCharacterMap.VIRTUAL_KEYBOARD).getEvents(text.toCharArray());
        if (keys == null) throw new Exception("the virtual keyboard cannot type: " + text);
        beforeInput = screen();
        for (KeyEvent key : keys) {
          long now = SystemClock.uptimeMillis();
          inject(KeyEvent.changeTimeRepeat(key, now, 0));
        }
        return;
      case "key":
        int code = request.getInt("code");
        beforeInput = screen();
        long now = SystemClock.uptimeMillis();
        inject(new KeyEvent(now, now, KeyEvent.ACTION_DOWN, code, 0));
        inject(new KeyEvent(now, SystemClock.uptimeMillis(), KeyEvent.ACTION_UP, code, 0));
        return;
      default:
        throw new Exception("unknown operation");
    }
  }

  /** Waits for a short pause in screen updates; a screen that never pauses is still read. */
  private static void settle() {
    // waitForIdle returns at once when the app has not started to react to the last input.
    while (beforeInput != null
        && beforeInput.equals(screen())
        && SystemClock.uptimeMillis() < lastInput + REACTION_MS) SystemClock.sleep(POLL_MS);
    beforeInput = null;
    try {
      ui.waitForIdle(100, 1000);
    } catch (java.util.concurrent.TimeoutException e) {
      // Endless animation.
    }
  }

  /** The element's position once two reads in a row agree, so a moving element is not missed. */
  private static Rect still(String text, long timeout) throws Exception {
    long end = SystemClock.uptimeMillis() + timeout;
    Rect before = find(text, timeout, true).bounds;
    while (true) {
      SystemClock.sleep(POLL_MS);
      Item item = match(items(), text, true);
      if (item != null && item.bounds.equals(before)) return before;
      if (SystemClock.uptimeMillis() > end) throw new NotYet("never stopped moving: " + text);
      before = item == null ? null : item.bounds;
    }
  }

  private static Item find(String text, long timeout, boolean toTap) throws Exception {
    long end = SystemClock.uptimeMillis() + timeout;
    while (true) {
      Item item = match(items(), text, toTap);
      if (item != null) return item;
      if (SystemClock.uptimeMillis() > end) throw new NotYet("not found: " + text);
      SystemClock.sleep(POLL_MS);
    }
  }

  /** To tap: an equal label, else one starting with the text; buttons first. Otherwise: any part. */
  private static Item match(List<Item> shown, String text, boolean toTap) {
    Item best = null;
    int bestScore = 0;
    for (Item item : shown) {
      int score = item.label.equals(text) ? 4 : item.label.startsWith(text) ? 2 : 0;
      if (!toTap && item.label.contains(text)) return item;
      if (score > 0 && item.click) score++;
      if (score > bestScore) {
        best = item;
        bestScore = score;
      }
    }
    return toTap ? best : null;
  }

  private static String screen() {
    StringBuilder all = new StringBuilder();
    for (Item item : items()) all.append(item.bounds.toShortString()).append(item.label).append('\n');
    return all.toString();
  }

  private static List<Item> items() {
    if (android.os.Build.VERSION.SDK_INT >= 34) ui.clearCache();
    List<Item> found = new ArrayList<>();
    collect(ui.getRootInActiveWindow(), found);
    return found;
  }

  private static void collect(AccessibilityNodeInfo node, List<Item> found) {
    if (node == null || !node.isVisibleToUser()) return;
    CharSequence label = node.getContentDescription();
    if (label == null || label.length() == 0) label = node.getText();
    if (label != null && label.length() > 0) {
      Item item = new Item(node, label.toString());
      // An element scrolled under a header can count as visible with nothing left to tap.
      if (!item.bounds.isEmpty()) found.add(item);
    }
    for (int i = 0; i < node.getChildCount(); i++) collect(node.getChild(i), found);
  }

  private static void swipe(int x, int y, int x2, int y2, int ms) throws Exception {
    beforeInput = screen();
    long down = SystemClock.uptimeMillis();
    touch(MotionEvent.ACTION_DOWN, down, x, y);
    if (x == x2 && y == y2) {
      SystemClock.sleep(ms);
    } else {
      // Always the same moves, ending on the end point: on a busy machine a swipe without them
      // would arrive as a tap.
      int moves = Math.max(5, ms / 16);
      for (int i = 1; i <= moves; i++) {
        SystemClock.sleep(Math.max(0, down + (long) ms * i / moves - SystemClock.uptimeMillis()));
        touch(MotionEvent.ACTION_MOVE, down, x + (x2 - x) * i / (float) moves,
            y + (y2 - y) * i / (float) moves);
      }
    }
    touch(MotionEvent.ACTION_UP, down, x2, y2);
  }

  private static void touch(int action, long down, float x, float y) throws Exception {
    MotionEvent event = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y, 0);
    event.setSource(InputDevice.SOURCE_TOUCHSCREEN);
    // Only the last event waits for the app, so that a slow app does not stretch the gesture.
    if (!ui.injectInputEvent(event, action == MotionEvent.ACTION_UP))
      throw new Exception("the device refused the input");
    lastInput = SystemClock.uptimeMillis();
    event.recycle();
  }

  private static void inject(InputEvent event) throws Exception {
    if (!ui.injectInputEvent(event, true)) throw new Exception("the device refused the input");
    lastInput = SystemClock.uptimeMillis();
  }

  /** The screen is not as wanted so far; the client decides whether to ask again. */
  private static final class NotYet extends Exception {
    NotYet(String message) {
      super(message);
    }
  }

  private static final class Item {
    final Rect bounds = new Rect();
    final String label;
    final boolean click;
    private final AccessibilityNodeInfo node;

    Item(AccessibilityNodeInfo node, String label) {
      this.node = node;
      this.label = label;
      this.click = node.isClickable();
      node.getBoundsInScreen(bounds);
    }

    JSONObject json() throws org.json.JSONException {
      return new JSONObject()
          .put("b", new JSONArray().put(bounds.left).put(bounds.top).put(bounds.right).put(bounds.bottom))
          .put("l", label)
          .put("click", click)
          .put("sel", node.isSelected() || node.isChecked())
          .put("off", !node.isEnabled())
          .put("foc", node.isFocused());
    }
  }
}
