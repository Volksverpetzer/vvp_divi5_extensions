import { type ModuleLibrary } from "@divi/types";

export interface ArticleCardAttrs {
  module: object;
  // attrName "hero.innerContent" in module.json: Divi stores the toggle's
  // value under hero.innerContent.<breakpoint>.value — see PR #105.
  hero?: {
    innerContent?: { desktop?: { value?: "on" | "off" } };
  };
  // Which post the card shows: the Loop's / page's ("context") or the
  // most-read article ("mostRead"); range and maxAge only apply to the latter.
  source?: {
    innerContent?: { desktop?: { value?: "context" | "mostRead" } };
  };
  range?: {
    innerContent?: { desktop?: { value?: string } };
  };
  maxAge?: {
    innerContent?: { desktop?: { value?: string } };
  };
}

export type ArticleCardEditProps =
  ModuleLibrary.Module.Component.EditProps<ArticleCardAttrs>;
