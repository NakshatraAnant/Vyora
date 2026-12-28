import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Link2 } from "lucide-react";
import { useState } from "react";
import { getInspirationData } from "@/functions/public";
import { imageSrc } from "@/lib/media";
import { useSavedBoards } from "@/lib/saved-boards";
import { seoHead } from "@/lib/seo";
import { Img } from "@/components/site/Img";
import { PageIntro } from "@/components/site/PageHero";
import { quietBtn } from "@/components/site/enquiry";
import { CtaLink } from "@/components/site/Primitives";
import { PageError } from "@/components/site/States";

type Search = { category?: string; boards?: string };
export const Route = createFileRoute("/inspiration")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const out: Search = {};
    if (typeof s["category"] === "string" && s["category"].length <= 80)
      out.category = s["category"];
    if (typeof s["boards"] === "string" && /^[a-z0-9,-]{1,600}$/.test(s["boards"]))
      out.boards = s["boards"];
    return out;
  },
  loader: () => getInspirationData(),
  head: ({ loaderData, matches }) =>
    seoHead({
      title: loaderData?.seoTitle ?? "Inspiration studio",
      description: loaderData?.seoDescription ?? "",
      path: "/inspiration",
      matches,
      image: loaderData?.boards[0]?.image,
    }),
  errorComponent: PageError,
  component: Inspiration,
});

type Board = Awaited<ReturnType<typeof getInspirationData>>["boards"][number];

function Inspiration() {
  const c = Route.useLoaderData();
  const { category, boards } = Route.useSearch();
  const { saved, toggle } = useSavedBoards();
  const [copied, setCopied] = useState<string | null>(null);
  const shared = boards ? boards.split(",") : null;
  const rooms = [...new Set(c.boards.map((b) => b.room))];
  const styles = [...new Set(c.boards.map((b) => b.style))];
  const list = shared
    ? c.boards.filter((b) => shared.includes(b.slug))
    : category
      ? c.boards.filter((b) => b.room === category || b.style === category)
      : c.boards;
  const mine = saved.filter((s) => c.boards.some((b) => b.slug === s));

  const share = async () => {
    const url = `${window.location.origin}/inspiration?boards=${mine.join(",")}`;
    try {
      if (navigator.share) await navigator.share({ title: "My VYORA board", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied("Link copied.");
      }
    } catch (e) {
      // Closing the share sheet is not a failure; a blocked clipboard is.
      if (!(e instanceof DOMException && e.name === "AbortError")) setCopied(url);
    }
  };
  const filter = (label: string, options: string[]) => (
    <nav aria-label={`Filter by ${label.toLowerCase()}`} className="flex flex-wrap gap-x-5 gap-y-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      {options.map((o) => (
        <Link
          key={o}
          to="/inspiration"
          search={category === o ? {} : { category: o }}
          resetScroll={false}
          aria-current={category === o ? "true" : undefined}
          className={`text-sm underline-offset-8 hover:underline ${category === o ? "font-medium underline decoration-bronze decoration-2" : ""}`}
        >
          {o}
        </Link>
      ))}
    </nav>
  );

  return (
    <>
      <PageIntro
        title={shared ? "A shared board." : c.title}
        intro={
          shared
            ? `${list.length} ${list.length === 1 ? "study" : "studies"} someone picked out for you.`
            : c.intro
        }
      />
      <div className="container-lux">
        {shared ? (
          <Link to="/inspiration" search={{}} className={quietBtn}>
            See every study
          </Link>
        ) : (
          <div className="space-y-4 border-y border-border py-5">
            {filter("Room", rooms)}
            {filter("Style", styles)}
          </div>
        )}
      </div>
      <div className="container-lux space-y-24 py-16 md:space-y-36 md:py-24">
        {list.map((b, i) => (
          <BoardView
            key={b.slug}
            b={b}
            flip={i % 2 === 1}
            saved={saved.includes(b.slug)}
            onToggle={() => toggle(b.slug)}
          />
        ))}
        {list.length === 0 && (
          <p className="py-20 text-center text-muted-foreground">
            Nothing here.{" "}
            <Link to="/inspiration" search={{}} className="underline">
              See every study
            </Link>
          </p>
        )}
      </div>
      {mine.length > 0 && (
        <section
          aria-label="Your board"
          className="sticky bottom-0 z-40 border-t border-border bg-card"
        >
          <div className="container-lux flex flex-wrap items-center justify-between gap-4 py-3">
            <p className="text-sm" aria-live="polite">
              <strong className="font-medium">{mine.length} saved</strong>
              {copied && <span className="ml-3 break-all text-muted-foreground">{copied}</span>}
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                to="/inspiration"
                search={{ boards: mine.join(",") }}
                className="hidden text-sm underline underline-offset-4 sm:inline"
              >
                View board
              </Link>
              <button type="button" onClick={() => void share()} className={quietBtn}>
                <Link2 className="h-4 w-4" aria-hidden /> Share
              </button>
              <CtaLink to="/brief" className="!px-5 !py-3">
                Use in a brief
              </CtaLink>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function BoardView({
  b,
  flip,
  saved,
  onToggle,
}: {
  b: Board;
  flip: boolean;
  saved: boolean;
  onToggle: () => void;
}) {
  return (
    <article id={b.slug} className="grid scroll-mt-28 gap-6 lg:grid-cols-12 lg:gap-10">
      <div className={`grid grid-cols-6 gap-3 lg:col-span-7 ${flip ? "lg:order-2" : ""}`}>
        <Img
          src={imageSrc(b.image)}
          alt={`${b.title}, concept visualisation`}
          sizes="(min-width: 64rem) 55vw, 100vw"
          className="col-span-6 aspect-[3/2] w-full object-cover"
        />
        <Img
          src={imageSrc(b.detail1)}
          alt=""
          sizes="(min-width: 64rem) 20vw, 40vw"
          className="col-span-2 aspect-square w-full object-cover"
        />
        <Img
          src={imageSrc(b.detail2)}
          alt=""
          sizes="(min-width: 64rem) 20vw, 40vw"
          className="col-span-2 aspect-square w-full object-cover"
        />
        <ul className="col-span-2 flex flex-col" aria-label="Palette">
          {b.palette.map((p) => (
            <li key={p} className="flex-1" style={{ backgroundColor: p }}>
              <span className="sr-only">{p}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className={`lg:col-span-4 lg:self-center ${flip ? "" : "lg:col-start-9"}`}>
        <p className="text-sm text-muted-foreground">
          {b.room}, {b.style.toLowerCase()}
        </p>
        <h2 className="mt-2 text-4xl md:text-5xl">{b.title}</h2>
        <p className="mt-4 leading-relaxed text-muted-foreground">{b.body}</p>
        <dl className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
          <div>
            <dt className="text-muted-foreground">Materials</dt>
            <dd className="mt-0.5 text-base">{b.materials.join(", ")}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Furniture</dt>
            <dd className="mt-0.5 text-base">{b.furniture.join(", ")}</dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={saved}
          className={`mt-7 inline-flex items-center gap-2 border px-5 py-3 text-sm font-medium transition-colors ${saved ? "border-primary bg-primary text-primary-foreground" : "border-input hover:border-foreground"}`}
        >
          <Bookmark className={`h-4 w-4 ${saved ? "fill-current" : ""}`} aria-hidden />
          {saved ? "Saved" : "Save"}
          <span className="sr-only"> {b.title}</span>
        </button>
      </div>
    </article>
  );
}
