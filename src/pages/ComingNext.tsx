import { PageHead } from '../ui/bits';

/** Screens from the approved mockups that are not built yet. */
export function ComingNext({ title }: { title: string }) {
  return (
    <>
      <PageHead title={title} />
      <div className="card"><p style={{ margin: 0 }}>This screen is in the approved mockups and is being built next.</p></div>
    </>
  );
}
