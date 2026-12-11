// Wildcard declaration so TS6 bundler mode accepts side-effect CSS imports.
declare module "*.css" {}

// @divi/types ships .ts source files that reference the global JSX namespace,
// which React 19 no longer declares globally. Re-export it from React.JSX.
declare namespace JSX {
  type Element = React.JSX.Element;
  type IntrinsicElements = React.JSX.IntrinsicElements;
  type ElementAttributesProperty = React.JSX.ElementAttributesProperty;
  type ElementChildrenAttribute = React.JSX.ElementChildrenAttribute;
}

// Ambient stubs for @divi/types peer dependencies that are not installed.
// @divi/types ships TypeScript source and imports from AI/editor packages
// that are not needed by this project.

declare module "@langchain/core/language_models/base" {
  export type LanguageModelLike = any;
}
declare module "@langchain/core/messages" {
  export type AIMessage = any;
  export type AIMessageChunk = any;
  export type BaseMessage = any;
  export type ToolMessage = any;
  // @divi/types 1.0.15+
  export type ToolCall = any;
}
declare module "@langchain/core/runnables" {
  export type RunnableConfig<_T = any> = any;
}
declare module "@langchain/core/tools" {
  export type DynamicStructuredToolInput<_T = any, _U = any, _V = any> = object;

  export type DynamicStructuredTool<
    _T = any,
    _U = any,
    _V = any,
    _W = any,
  > = object;
  export type StructuredToolInterface = any;
}
declare module "@langchain/langgraph/web" {
  export type AnnotationRoot<_T = any> = any;
  export type BaseChannel<_T = any, _U = any, _V = any> = any;
  export type Command = any;
  export const MessagesAnnotation: { spec: any };
  export type OverwriteValue<_T = any> = any;

  export type CompiledStateGraph<
    _TS = any,
    _TU = any,
    _TN extends string = string,
  > = object;
}
declare module "@langchain/langgraph-checkpoint" {
  export type BaseCheckpointSaver = any;
}
declare module "zod" {
  namespace z {
    type ZodTypeAny = any;

    type output<_T> = any;

    type input<_T> = any;

    type infer<_T> = any;
  }
  export { z };
}
declare module "@tinymce/tinymce-react" {
  export type Editor = any;
  export type IAllProps = any;
}
// @divi/types 1.0.14+: notes drag & drop, and an augmentation of
// @wordpress/data's registry (only valid when the module exists).
declare module "@dnd-kit/core" {
  export type DragEndEvent = any;
}
declare module "@wordpress/data" {
  // Empty on purpose: @divi/types adds its members by declaration merging.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface DataRegistry {}
}
// @divi/types 1.0.15+: the Map field references the Google Maps API's
// global declarations (@types/google.maps), which it doesn't install.
declare namespace google.maps {
  type Geocoder = any;
  type LatLng = any;
  type LatLngLiteral = any;
  type Map = any;
  type MapOptions = any;
  type Marker = any;
  type MarkerOptions = any;
  type Point = any;
  type Size = any;
  const GeocoderStatus: any;
  const MapTypeId: any;
  const event: { clearInstanceListeners: any };
}
