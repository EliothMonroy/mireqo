import type { ComponentProps, ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type PressableProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appearances } from '../../data/appearance';
import { useAppearance } from '../../data/appearance-context';
import { useInterests } from '../../data/interests-context';
import { useReminders } from '../../data/reminders-context';
import { categoryNames } from '../../domain/discovery-filters';
import { reminderTimes } from '../../domain/reminders';
import { Choice, rowStyles } from '../../ui/Choice';
import { Heading, ScreenTitle } from '../../ui/Headings';
import { Notice } from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';

export function SettingsScreen({
  location,
  locationProblem,
  onChooseArea,
  onChooseInterests,
  onOpenAbout,
}: {
  location: string;
  locationProblem: ComponentProps<typeof Notice> | null;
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
        <ScreenTitle title="Settings" />
        <View style={styles.section}>
          <Heading title="Discovery" maxFontSizeMultiplier={1.6} />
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
          <Heading title="Appearance" maxFontSizeMultiplier={1.6} />
          {appearance.problem && <Notice {...appearance.problem} />}
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Appearance"
            style={styles.gap}
          >
            {appearances.map(({ id, label }) => (
              <Choice
                key={id}
                role="radio"
                label={label}
                checked={appearance.choice === id}
                onPress={() => appearance.choose(id)}
              />
            ))}
          </View>
        </View>
        <View style={styles.section}>
          <Heading title="Notifications" maxFontSizeMultiplier={1.6} />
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
                  role="radio"
                  label={label}
                  checked={reminders.choice === id}
                  onPress={() => reminders.choose(id)}
                />
              ))}
            </View>
          )}
        </View>
        <View style={styles.section}>
          <Heading title="About" maxFontSizeMultiplier={1.6} />
          <Row title="About Mireqo" onPress={onOpenAbout} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
function SwitchRow({
  label,
  checked,
  disabled,
  ...row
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
    <Row
      {...row}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
    >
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
    </Row>
  );
}
// By default a button that opens something, with an arrow at its end.
function Row({
  title,
  value,
  children,
  ...control
}: Omit<PressableProps, 'style' | 'children'> & {
  title: string;
  value?: string;
  children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      {...control}
      style={({ pressed }) => [
        rowStyles.row,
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
          style={[rowStyles.label, { color: theme.text }]}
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
      {children ?? (
        <Text
          maxFontSizeMultiplier={2.5}
          style={[rowStyles.label, { color: theme.accent }]}
        >
          →
        </Text>
      )}
    </Pressable>
  );
}
const local = StyleSheet.create({ text: { flex: 1, gap: 4 } });
