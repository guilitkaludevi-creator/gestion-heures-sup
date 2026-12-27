import {
  BriefcaseBusiness,
  ClipboardCheck,
  FileSpreadsheet,
  Lock,
  PlusCircle,
  SearchCheck,
  Settings2
} from 'lucide-react';
import type { WorkspaceView } from './HeaderBar';

interface MobileTabBarProps {
  activeView: WorkspaceView;
  isAdmin: boolean;
  openOffersCount: number;
  pendingCandidaciesCount: number;
  onSelectTracking: () => void;
  onSelectOffers: () => void;
  onSelectAdminOrLogin: () => void;
  onSelectAdminOffers: () => void;
  onSelectExcel: () => void;
  onSelectSettings: () => void;
}

export function MobileTabBar({
  activeView,
  isAdmin,
  openOffersCount,
  pendingCandidaciesCount,
  onSelectTracking,
  onSelectOffers,
  onSelectAdminOrLogin,
  onSelectAdminOffers,
  onSelectExcel,
  onSelectSettings
}: MobileTabBarProps) {
  return (
    <nav className="mobile-bottom-nav glass-surface-strong" aria-label="Navigation mobile">
      <button
        type="button"
        className={`mobile-tab-btn ${activeView === 'offers' ? 'is-active' : ''}`}
        onClick={onSelectOffers}
      >
        <BriefcaseBusiness size={18} aria-hidden="true" />
        <span>Créneaux</span>
        {openOffersCount > 0 && <span className="tab-dot">{openOffersCount}</span>}
      </button>

      <button
        type="button"
        className={`mobile-tab-btn ${activeView === 'tracking' ? 'is-active' : ''}`}
        onClick={onSelectTracking}
      >
        <SearchCheck size={18} aria-hidden="true" />
        <span>Suivi</span>
      </button>

      {isAdmin ? (
        <>
          <button
            type="button"
            className={`mobile-tab-btn ${activeView === 'admin_offers' ? 'is-active' : ''}`}
            onClick={onSelectAdminOffers}
          >
            <PlusCircle size={18} aria-hidden="true" />
            <span>Offres</span>
            {pendingCandidaciesCount > 0 && (
              <span className="tab-dot">{pendingCandidaciesCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`mobile-tab-btn ${activeView === 'admin' ? 'is-active' : ''}`}
            onClick={onSelectAdminOrLogin}
          >
            <ClipboardCheck size={18} aria-hidden="true" />
            <span>Revalid.</span>
          </button>

          <button
            type="button"
            className={`mobile-tab-btn ${activeView === 'excel' ? 'is-active' : ''}`}
            onClick={onSelectExcel}
          >
            <FileSpreadsheet size={18} aria-hidden="true" />
            <span>Octime</span>
          </button>

          <button
            type="button"
            className={`mobile-tab-btn ${activeView === 'settings' ? 'is-active' : ''}`}
            onClick={onSelectSettings}
          >
            <Settings2 size={18} aria-hidden="true" />
            <span>Param.</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          className="mobile-tab-btn"
          onClick={onSelectAdminOrLogin}
        >
          <Lock size={18} aria-hidden="true" />
          <span>Admin</span>
        </button>
      )}
    </nav>
  );
}
