import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { CharacterStatsContent } from './CharacterStatsContent';

interface CharacterSheetModalProps {
  lastZone: string | null;
  onOpenSkillTree: () => void;
  onClose: () => void;
}

export function CharacterSheetModal({
  lastZone,
  onOpenSkillTree,
  onClose,
}: CharacterSheetModalProps) {
  const { t } = useTranslation();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="cs-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t('characterSheet.title')}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ornate PoE 2 Crown Header */}
        <header className="cs-crown">
          <div className="cs-crown-wings" aria-hidden="true" />
          <div className="cs-banner">
            <h2>{t('characterSheet.title')}</h2>
          </div>
          <button
            className="cs-close-btn"
            onClick={onClose}
            title={t('common.close')}
            aria-label={t('common.close')}
          >
            <X size={14} />
          </button>
        </header>

        <CharacterStatsContent
          lastZone={lastZone}
          onOpenSkillTree={() => {
            onClose();
            onOpenSkillTree();
          }}
        />
      </div>
    </div>
  );
}
