import Constants from 'expo-constants';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { source } from '../../domain/area-boundaries.json';
import { Action } from '../../ui/Action';
import { Heading, ScreenTitle } from '../../ui/Headings';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';
import { t } from '../../text';

export function AboutScreen({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const version = Constants.expoConfig?.version;
  const copy = [styles.copy, { color: theme.text }];
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={[styles.content, styles.gap]}>
        <ScreenTitle title={t.about.title} />
        <Text style={copy}>{t.about.purpose}</Text>
        <Text style={copy}>{t.common.demoIntroduction}</Text>
        <Heading
          title={t.about.privacyTitle}
          maxFontSizeMultiplier={1.6}
          style={local.heading}
        />
        {t.about.privacy.map((paragraph) => (
          <Text key={paragraph} style={copy}>
            {paragraph}
          </Text>
        ))}
        <Text style={[styles.copy, { color: theme.muted }]}>
          {t.about.boundaries(source)}
        </Text>
        {version && (
          <Text style={[styles.copy, { color: theme.muted }]}>
            {t.about.version(version)}
          </Text>
        )}
        <View style={local.done}>
          <Action label={t.common.done} onPress={onDone} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const local = StyleSheet.create({
  heading: { marginTop: 18 },
  done: { marginTop: 24 },
});
