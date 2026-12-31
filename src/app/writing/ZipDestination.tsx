import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { closeModal, isBackdropClick, showModal } from '../modal';
import type { WritingCopy } from './copy';
import type { ChooseZipFolder } from './files';

type Choice = Awaited<ReturnType<ChooseZipFolder>>;

export function useZipDestination(profileId: string, t: WritingCopy) {
  const heading = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [paths, setPaths] = useState<{ file: string; folder: string; example: string }>();
  const active = useRef<string | undefined>(undefined);
  const pending = useRef<((choice?: Choice) => void) | undefined>(undefined);
  useLayoutEffect(() => {
    active.current = profileId;
    return () => {
      active.current = undefined;
      pending.current?.();
      pending.current = undefined;
    };
  }, [profileId]);
  useLayoutEffect(() => { if (paths) showModal(dialog.current); }, [paths]);

  const choose: ChooseZipFolder = (file, folder, example) => new Promise(resolve => {
    if (active.current !== profileId || pending.current) return resolve(undefined);
    pending.current = resolve;
    setPaths({ file, folder, example });
  });
  function finish(choice?: Choice) {
    closeModal(dialog.current, () => {
      setPaths(undefined);
      pending.current?.(choice);
      pending.current = undefined;
    });
  }
  return { choose, dialog: paths && createPortal(
    <dialog ref={dialog} className="practice-restart-dialog writing-zip-choice" aria-labelledby={heading}
      onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); finish(); }}
      onClick={event => { if (isBackdropClick(event)) finish(); }}>
      <h2 id={heading}>{t.zipDestination}</h2>
      <p dir="auto">{paths.file}</p>
      <button type="button" className="button" onClick={() => finish('archive')}>
        {t.zipOriginal}<bdi dir="ltr">{paths.example}</bdi>
      </button>
      <button type="button" className="button" onClick={() => finish('current')}>
        {t.zipCurrent}<bdi dir="ltr">{paths.folder}/{paths.example}</bdi>
      </button>
      <button type="button" className="button" onClick={() => finish()}>{t.cancel}</button>
    </dialog>, document.body) };
}
