import { SearchScreen } from '../features/search/SearchScreen';
import { AreaGate } from './AreaGate';
export function SearchExperience() {
  return (
    <AreaGate>
      {(data, chooseArea) => (
        <SearchScreen data={data} onChangeArea={chooseArea} />
      )}
    </AreaGate>
  );
}
