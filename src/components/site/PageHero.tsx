/* Inner-page hero: the same rounded black frame as the home hero (the header sits inside it), with a title and a lede. */
export function PageHero({ title, lede, eyebrow, children }: { title: React.ReactNode; lede?: React.ReactNode; eyebrow?: string; children?: React.ReactNode }) {
  return (
    <section className="sx-dark sx-frame" data-hero>
      <div className="px-5 pb-12 pt-[132px] md:px-10 md:pb-16 md:pt-[180px]">
        {eyebrow ? <span className="sx-tag">{eyebrow}</span> : null}
        <h1 className={`sx-h1 max-w-[980px] ${eyebrow ? "mt-6" : ""}`}>{title}</h1>
        {lede ? <p className="sx-cond mt-6 max-w-[760px] text-[var(--color-muted)]">{lede}</p> : null}
        {children ? <div className="mt-8">{children}</div> : null}
      </div>
    </section>
  );
}

export function Block({ id, title, children, className = "" }: { id?: string; title: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`sx-section sx-wrap scroll-mt-24 ${className}`}>
      <span className="sx-tick" aria-hidden />
      <h2 className="sx-h2" data-reveal>
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}
