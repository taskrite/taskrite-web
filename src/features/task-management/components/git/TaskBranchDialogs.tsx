import type { Task } from '../../types';
import BranchNameModal, { type BranchNameModalProps } from './BranchNameModal';
import BranchPromptModal from './BranchPromptModal';

export type TaskBranchDialogsProps = Omit<
  BranchNameModalProps,
  'onClose' | 'onGitLabProjectChange' | 'onBranchDraftNameChange' | 'onCreateBranch'
> & {
  showBranchPromptModal: boolean;
  showBranchNameModal: boolean;
  /** The move that waits for the branch decision. */
  pendingBranchMove: { task: Task } | null;
  setShowBranchPromptModal: (open: boolean) => void;
  setPendingBranchMove: (move: null) => void;
  setBranchDraftName: (name: string) => void;
  setSelectedGitLabProjectKey: (key: string) => void;
  handleDeclineBranchPrompt: () => void;
  handleAcceptBranchPrompt: () => void;
  handleCreateBranchForMove: () => void;
  closeBranchNameModal: () => void;
};

/** Asks for a Git branch when a task starts moving, then for the branch's project and name. */
export function TaskBranchDialogs({
  showBranchPromptModal,
  showBranchNameModal,
  pendingBranchMove,
  setShowBranchPromptModal,
  setPendingBranchMove,
  setBranchDraftName,
  setSelectedGitLabProjectKey,
  handleDeclineBranchPrompt,
  handleAcceptBranchPrompt,
  handleCreateBranchForMove,
  closeBranchNameModal,
  ...branch
}: TaskBranchDialogsProps) {
  if (!pendingBranchMove) return null;
  return (
    <>
      {showBranchPromptModal && (
        <BranchPromptModal
          task={pendingBranchMove.task}
          locale={branch.locale}
          theme={branch.theme}
          onClose={() => {
            setShowBranchPromptModal(false);
            setPendingBranchMove(null);
            setBranchDraftName('');
          }}
          onDecline={handleDeclineBranchPrompt}
          onAccept={handleAcceptBranchPrompt}
        />
      )}
      {showBranchNameModal && (
        <BranchNameModal
          {...branch}
          onClose={closeBranchNameModal}
          onGitLabProjectChange={setSelectedGitLabProjectKey}
          onBranchDraftNameChange={setBranchDraftName}
          onCreateBranch={handleCreateBranchForMove}
        />
      )}
    </>
  );
}
