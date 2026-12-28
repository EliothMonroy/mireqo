import { Text } from 'react-native';

export const EventDetailsScreen = ({
  id,
  onBack,
}: {
  id: string;
  onBack: () => void;
}) => <Text onPress={onBack}>{`Details of ${id}`}</Text>;
