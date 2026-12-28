import { img } from "@/assets/images";
import { TextLink } from "./Primitives";
import { PageHero } from "./PageHero";
import type { LinkProps } from "@tanstack/react-router";

export function NotFound({
  title = "This page isn't here.",
  to = "/",
  label = "Back to the homepage",
}: {
  title?: string;
  to?: NonNullable<LinkProps["to"]>;
  label?: string;
}) {
  return (
    <PageHero
      title={title}
      intro="It may have moved, or the address may have a typo in it."
      image={img.courtyard}
      alt=""
    >
      <div className="mt-8">
        <TextLink to={to}>{label}</TextLink>
      </div>
    </PageHero>
  );
}
