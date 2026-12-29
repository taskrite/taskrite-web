import { chatPanelText } from '../../../utils/chatPanelText';
import { DetailsSection } from '../DetailsSection';

export type DetailsRecentFile = { id: number; originalName: string };

/** Tiles in the row; when there are more files the last tile says how many. */
const TILE_COUNT = 3;

const extensionLabel = (fileName: string) =>
  fileName.includes('.') ? fileName.split('.').pop()!.slice(0, 4).toUpperCase() : 'FILE';

export function DetailsRecentFiles({
  files,
  locale,
  onSeeAll,
}: {
  files: DetailsRecentFile[];
  locale: string;
  onSeeAll?: () => void;
}) {
  if (!files.length) return null;
  const shown = files.slice(0, files.length > TILE_COUNT ? TILE_COUNT - 1 : TILE_COUNT);
  const hiddenCount = files.length - shown.length;
  return (
    <DetailsSection title={chatPanelText(locale, 'recentFiles')} count={files.length}>
      <ul className="chat-details-files">
        {shown.map(file => (
          <li key={file.id}>
            <button type="button" onClick={onSeeAll} title={file.originalName} disabled={!onSeeAll}>
              <b>{extensionLabel(file.originalName)}</b>
              <span>{file.originalName}</span>
            </button>
          </li>
        ))}
        {hiddenCount > 0 && (
          <li>
            <button
              type="button"
              className="is-more"
              onClick={onSeeAll}
              disabled={!onSeeAll}
              aria-label={chatPanelText(locale, 'moreFiles', { count: hiddenCount })}
            >
              +{hiddenCount}
            </button>
          </li>
        )}
      </ul>
    </DetailsSection>
  );
}
