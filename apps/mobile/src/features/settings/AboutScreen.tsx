import Constants from 'expo-constants';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { source } from '../../domain/area-boundaries.json';
import { Action } from '../../ui/Action';
import { Heading, ScreenTitle } from '../../ui/Headings';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';

// Review when real event sources are added.
const privacy = [
  "Mireqo has no accounts. Your area, interests, appearance, recent searches and saved events are kept on this phone, and may be included in your phone's own backups.",
  "To show events, the app sends Mireqo's server the area, dates, filters and words you search for, and which events you open or have saved when it updates them. Interests are sent as a category filter, without anything that says who you are.",
  "Mireqo uses your phone's location only when you tap Use My Location, to find the area you are in. The location is not stored and not sent to Mireqo's server. Directions, event links and sharing open other apps or websites, which have their own rules. Event pictures can load from other websites too.",
  "If you turn on reminders, they are scheduled on this phone and can show an event's name on your lock screen. While they are on, Mireqo also updates the saved events that start soon when you open it.",
];

export function AboutScreen({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const version = Constants.expoConfig?.version;
  const copy = [styles.copy, { color: theme.text }];
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={[styles.content, styles.gap]}>
        <ScreenTitle title="About Mireqo" />
        <Text style={copy}>
          Mireqo helps you find events in the area you choose.
        </Text>
        <Text style={copy}>
          You’ll be browsing demonstration events, created to explore the
          experience. These are not real event listings.
        </Text>
        <Heading
          title="Privacy"
          maxFontSizeMultiplier={1.6}
          style={local.heading}
        />
        {privacy.map((paragraph) => (
          <Text key={paragraph} style={copy}>
            {paragraph}
          </Text>
        ))}
        <Text style={[styles.copy, { color: theme.muted }]}>
          Area boundaries: {source}, simplified by Mireqo.
        </Text>
        {version && (
          <Text style={[styles.copy, { color: theme.muted }]}>
            Version {version}
          </Text>
        )}
        <View style={local.done}>
          <Action label="Done" onPress={onDone} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const local = StyleSheet.create({
  heading: { marginTop: 18 },
  done: { marginTop: 24 },
});
