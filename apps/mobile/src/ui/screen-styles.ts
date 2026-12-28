import { StyleSheet } from 'react-native';
export const screenStyles = StyleSheet.create({
  listHeader: { marginBottom: 16 },
  screen: { flex: 1 },
  content: {
    padding: 24,
    paddingBottom: 40,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  title: { fontSize: 36, fontWeight: '600', letterSpacing: -1.2 },
  heading: { fontSize: 24, fontWeight: '600', letterSpacing: -0.6 },
  copy: { fontSize: 14, lineHeight: 21 },
  section: { marginTop: 30, gap: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  gap: { gap: 12 },
  // The smallest size of something to tap.
  touchTarget: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { gap: 12, marginTop: 24 },
});
