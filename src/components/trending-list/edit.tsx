import React, { type ReactElement } from "react";
import { ModuleContainer } from "@divi/module";
import { MetaText } from "@volksverpetzer/ui-web";
import { type TrendingListEditProps, type TrendingListItem } from "./types";
import { ModuleStyles } from "./styles";
import { moduleClassnames } from "./module-classnames";
import { ModuleScriptData } from "./module-script-data";
import { formatAuthors } from "./formatAuthors";

const PLACEHOLDER_ITEMS: TrendingListItem[] = [
  {
    title:
      "Bärbel Bas hat RECHT: Aber Tagesthemen stimmen NIUS, BILD & AfD zu!?",
    link: "#",
    date: "8. Mai 2026",
    authors: ["Thomas Laschyk", "Bella Kratzenbach"],
  },
  {
    title: "75 % wollen KEINEN AfD-Kanzler: Wie die WELT für die AfD lügt",
    link: "#",
    date: "7. Mai 2026",
    authors: ["Thomas Laschyk"],
  },
  {
    title: "Faktencheck: Beispielartikel",
    link: "#",
    date: "6. Mai 2026",
    authors: ["Thomas Laschyk"],
  },
];

export const TrendingListEdit = (
  props: TrendingListEditProps,
): ReactElement => {
  const { attrs, elements, id, name } = props;
  const a = attrs as any;
  // Mirror RenderCallbackTrait.php: off unless explicitly "on", and trim
  // before falling back to "Trending".
  const showHeadline = a.showHeadline?.innerContent?.desktop?.value === "on";
  const headlineText =
    (a.headline?.innerContent?.desktop?.value ?? "").trim() || "Trending";

  return (
    <ModuleContainer
      attrs={attrs}
      elements={elements}
      id={id}
      name={name}
      stylesComponent={ModuleStyles}
      classnamesFunction={moduleClassnames}
      scriptDataComponent={ModuleScriptData}
    >
      {elements.styleComponents({ attrName: "module" })}

      <div className="vvp-trending-list">
        {showHeadline && (
          <h2 className="vvp-tl__section-title">{headlineText}</h2>
        )}
        <div className="vvp-tl__list">
          {PLACEHOLDER_ITEMS.map((item) => (
            <div key={item.link + item.title} className="vvp-tl__item">
              <a href={item.link} className="vvp-tl__title">
                {item.title}
              </a>
              <MetaText className="vvp-tl__meta">
                von {formatAuthors(item.authors)} | {item.date}
              </MetaText>
            </div>
          ))}
        </div>
      </div>
    </ModuleContainer>
  );
};
