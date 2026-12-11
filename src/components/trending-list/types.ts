import { type ModuleLibrary } from "@divi/types";

export interface TrendingListAttrs {
  module: object;
  range: object;
  maxAge?: object;
  skipFirst?: object;
  headline?: object;
  showHeadline?: object;
}

export type TrendingListEditProps =
  ModuleLibrary.Module.Component.EditProps<TrendingListAttrs>;

export interface TrendingListItem {
  title: string;
  link: string;
  date: string;
  authors: string[];
}
