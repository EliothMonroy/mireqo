import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action } from '../../ui/Action';
import { ScreenTitle } from '../../ui/Headings';
import { screenStyles as styles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';

export function NotFoundScreen({
  label,
  onLeave,
}: {
  label: string;
  onLeave: () => void;
}) {
  const theme = useTheme();
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView contentContainerStyle={[styles.content, local.content]}>
        <ScreenTitle title="This link doesn’t work" />
        <Text style={[local.copy, { color: theme.muted }]}>
          It may be incomplete, or the page is no longer in Mireqo.
        </Text>
        <View style={local.action}>
          <Action label={label} onPress={onLeave} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const local = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', gap: 16 },
  copy: { fontSize: 16, lineHeight: 24 },
  action: { marginTop: 12 },
});
