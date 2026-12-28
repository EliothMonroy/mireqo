import type { ComponentProps } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appearances } from '../../data/appearance';
import { useAppearance } from '../../data/appearance-context';
import { useInterests } from '../../data/interests-context';
import { useReminders } from '../../data/reminders-context';
import { categoryNames } from '../../domain/discovery-filters';
import { reminderTimes } from '../../domain/reminders';
import { Notice } from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';

export function SettingsScreen({
  location,
  locationProblem = null,
  onChooseArea,
  onChooseInterests,
  onOpenAbout,
}: {
  location: string;
  locationProblem?: ComponentProps<typeof Notice> | null;
  onChooseArea: () => void;
  onChooseInterests: () => void;
  onOpenAbout: () => void;
}) {
  const theme = useTheme();
  const interests = useInterests();
  const appearance = useAppearance();
  const reminders = useReminders();
  // A choice that could not be read is not the same as off.
  const reminderState = reminders.hydrating
    ? 'Loading…'
    : reminders.on
      ? 'On'
      : reminders.choice === null && !reminders.restored
        ? 'Could not be loaded'
        : 'Off';
  // Choices made while loading are not yet the whole list.
  const interestNames = interests.hydrating
    ? 'Loading…'
    : categoryNames(interests.items) ||
      (interests.store.restored() ? 'None chosen' : 'Could not be loaded');
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.6}
          style={[styles.title, { color: theme.text }]}
        >
          Settings
        </Text>
        <View style={styles.section}>
          <Heading title="Discovery" />
          <Row title="Location" value={location} onPress={onChooseArea} />
          {locationProblem && <Notice {...locationProblem} />}
          <Row
            title="Interests"
            value={interestNames}
            onPress={onChooseInterests}
          />
          {interests.problem && <Notice {...interests.problem} />}
        </View>
        <View style={styles.section}>
          <Heading title="Appearance" />
          {appearance.problem && <Notice {...appearance.problem} />}
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Appearance"
            style={styles.gap}
          >
            {appearances.map(({ id, label }) => (
              <Choice
                key={id}
                label={label}
                checked={appearance.choice === id}
                onPress={() => appearance.choose(id)}
              />
            ))}
          </View>
        </View>
        <View style={styles.section}>
          <Heading title="Notifications" />
          {reminders.problem && <Notice {...reminders.problem} />}
          <SwitchRow
            title="Event reminders"
            // A switch can only say on or off.
            label={
              reminders.on || reminderState === 'Off'
                ? 'Event reminders'
                : `Event reminders, ${reminderState}`
            }
            value={reminderState}
            checked={reminders.on}
            disabled={reminders.hydrating}
            onPress={() =>
              reminders.on ? reminders.choose('off') : void reminders.turnOn()
            }
          />
          {reminders.on && reminders.permission === 'denied' && (
            <Notice
              message="Your phone does not allow notifications from Mireqo, so no reminder will appear."
              label="Open phone settings"
              onPress={reminders.openSettings}
            />
          )}
          {reminders.settingsProblem && (
            <Notice message={reminders.settingsProblem} />
          )}
          {/* Before it has been asked, iOS has no settings to open. */}
          {reminders.on && reminders.permission === 'askable' && (
            <Notice
              message="Your phone does not allow notifications from Mireqo yet, so no reminder will appear."
              label="Allow notifications"
              onPress={() => void reminders.turnOn()}
            />
          )}
          {reminders.failed && reminders.choice !== null && (
            <Notice
              message={`Reminders could not be ${reminders.on ? 'scheduled' : 'removed'}. Mireqo will try again when you next open it.`}
              label="Try again"
              onPress={reminders.retryScheduling}
            />
          )}
          {reminders.on && (
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="Remind me"
              style={styles.gap}
            >
              {reminderTimes.map(({ id, label }) => (
                <Choice
                  key={id}
                  label={label}
                  checked={reminders.choice === id}
                  onPress={() => reminders.choose(id)}
                />
              ))}
            </View>
          )}
        </View>
        <View style={styles.section}>
          <Heading title="About" />
          <Row title="About Mireqo" onPress={onOpenAbout} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
function Heading({ title }: { title: string }) {
  const theme = useTheme();
  return (
    <Text
      accessibilityRole="header"
      maxFontSizeMultiplier={1.6}
      style={[styles.heading, { color: theme.text }]}
    >
      {title}
    </Text>
  );
}
// One of a set in which exactly one is chosen.
function Choice({
  label,
  checked,
  onPress,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = checked ? theme.background : theme.text;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[
        local.row,
        {
          backgroundColor: checked ? theme.accent : theme.surface,
          borderColor: checked ? theme.accent : theme.border,
        },
      ]}
    >
      <View style={local.text}>
        <Text maxFontSizeMultiplier={2.5} style={[local.label, { color }]}>
          {label}
        </Text>
      </View>
      <View style={local.mark}>
        {checked && (
          <Text maxFontSizeMultiplier={2.5} style={[local.label, { color }]}>
            ✓
          </Text>
        )}
      </View>
    </Pressable>
  );
}
// A row that turns something on or off.
function SwitchRow({
  title,
  label,
  value,
  checked,
  disabled,
  onPress,
}: {
  title: string;
  label: string;
  value: string;
  checked: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        local.row,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={local.text}>
        <Text
          maxFontSizeMultiplier={2.5}
          style={[local.label, { color: theme.text }]}
        >
          {title}
        </Text>
        <Text
          maxFontSizeMultiplier={2.5}
          style={[styles.copy, { color: theme.muted }]}
        >
          {value}
        </Text>
      </View>
      {/* Shows the state; the whole row is what a person taps or hears. */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Switch
          value={checked}
          disabled={disabled}
          // Android's thumb is wider than its track, so it must stand out from
          // the row. The iPhone's stays white, inside the track.
          {...(Platform.OS === 'android'
            ? {
                trackColor: { true: theme.border, false: theme.border },
                thumbColor: checked ? theme.accent : theme.muted,
              }
            : {
                trackColor: { true: theme.accent, false: theme.border },
                ios_backgroundColor: theme.border,
              })}
        />
      </View>
    </Pressable>
  );
}
// A row that opens something.
function Row({
  title,
  value,
  onPress,
}: {
  title: string;
  value?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        local.row,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={local.text}>
        <Text
          maxFontSizeMultiplier={2.5}
          style={[local.label, { color: theme.text }]}
        >
          {title}
        </Text>
        {value && (
          <Text
            maxFontSizeMultiplier={2.5}
            style={[styles.copy, { color: theme.muted }]}
          >
            {value}
          </Text>
        )}
      </View>
      <Text
        maxFontSizeMultiplier={2.5}
        style={[local.label, { color: theme.accent }]}
      >
        →
      </Text>
    </Pressable>
  );
}
const local = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 4 },
  label: { fontSize: 18, fontWeight: '600' },
  mark: { minWidth: 24, alignItems: 'flex-end' },
});
