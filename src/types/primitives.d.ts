/**
 * Type-only helper for identifiers that must not be mixed accidentally.
 * Domain-specific aliases will be introduced from observed runtime shapes
 * in migration phase 2. This declaration emits no JavaScript.
 */
type PMBrand<Value, Name extends string> = Value & {
  readonly __pmBrand: Name;
};
