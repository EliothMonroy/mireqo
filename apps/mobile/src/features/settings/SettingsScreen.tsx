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
import { t } from '../../text';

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
    ? t.common.loading
    : reminders.on
      ? t.settings.on
      : reminders.choice === null && !reminders.restored
        ? t.common.notLoaded
        : t.settings.off;
  // Choices made while loading are not yet the whole list.
  const interestNames = interests.hydrating
    ? t.common.loading
    : categoryNames(interests.items) ||
      (interests.store.restored()
        ? t.settings.noInterests
        : t.common.notLoaded);
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenTitle title={t.settings.title} />
        <View style={styles.section}>
          <Heading title={t.settings.discovery} maxFontSizeMultiplier={1.6} />
          <Row
            title={t.settings.location}
            value={location}
            onPress={onChooseArea}
          />
          {locationProblem && <Notice {...locationProblem} />}
          <Row
            title={t.settings.interests}
            value={interestNames}
            onPress={onChooseInterests}
          />
          {interests.problem && <Notice {...interests.problem} />}
        </View>
        <View style={styles.section}>
          <Heading title={t.settings.appearance} maxFontSizeMultiplier={1.6} />
          {appearance.problem && <Notice {...appearance.problem} />}
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t.settings.appearance}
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
          <Heading
            title={t.settings.notifications}
            maxFontSizeMultiplier={1.6}
          />
          {reminders.problem && <Notice {...reminders.problem} />}
          <SwitchRow
            title={t.reminders.title}
            // A switch can only say on or off.
            label={
              reminders.on || reminderState === t.settings.off
                ? t.reminders.title
                : `${t.reminders.title}, ${reminderState}`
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
              message={t.reminders.blocked}
              label={t.common.openPhoneSettings}
              onPress={reminders.openSettings}
            />
          )}
          {reminders.settingsProblem && (
            <Notice message={reminders.settingsProblem} />
          )}
          {/* Before it has been asked, iOS has no settings to open. */}
          {reminders.on && reminders.permission === 'askable' && (
            <Notice
              message={t.reminders.notYetAllowed}
              label={t.settings.allowNotifications}
              onPress={() => void reminders.turnOn()}
            />
          )}
          {reminders.failed && reminders.choice !== null && (
            <Notice
              message={
                reminders.on ? t.reminders.notScheduled : t.reminders.notRemoved
              }
              label={t.common.tryAgain}
              onPress={reminders.retryScheduling}
            />
          )}
          {reminders.on && (
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={t.settings.remindMe}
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
          <Heading
            title={t.settings.aboutHeading}
            maxFontSizeMultiplier={1.6}
          />
          <Row title={t.about.title} onPress={onOpenAbout} />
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
