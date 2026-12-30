import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action } from '../../ui/Action';
import { ScreenTitle } from '../../ui/Headings';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';
import { t } from '../../text';

export function WelcomeScreen({ onStart }: { onStart: () => void }) {
  const theme = useTheme();
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={[styles.content, local.content]}>
        <Image
          accessible={false}
          source={require('../../../assets/catalog/market.jpg')}
          style={local.picture}
        />
        <ScreenTitle title={t.welcome.title} />
        <Text
          maxFontSizeMultiplier={2.5}
          style={[local.copy, { color: theme.muted }]}
        >
          {t.welcome.explanation}
        </Text>
        <View style={local.start}>
          <Action label={t.welcome.start} onPress={onStart} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const local = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', gap: 16 },
  picture: { width: '100%', height: 220, borderRadius: 24, marginBottom: 12 },
  copy: { fontSize: 16, lineHeight: 24 },
  start: { marginTop: 12 },
});
