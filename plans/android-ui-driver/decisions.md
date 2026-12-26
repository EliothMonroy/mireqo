# Decisions

The user authorized pull requests for all wins found. No product behavior changes. These are routine choices:

| ID  | Decision                                                                              | Reason                                                      |
| --- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| D01 | A small Java helper started with `app_process`, using Android's own `uiautomator.jar` | Needs no new dependency and installs no app                 |
| D02 | Compile on first use; commit no binary                                                | The JDK and SDK are already pinned prerequisites            |
| D03 | Reach the helper through the adb server's socket                                      | No port forwarding to clean up, and no adb process per step |
| D04 | The helper ends after 10 idle minutes or on `stop`                                    | Android allows one UiAutomation connection at a time        |
