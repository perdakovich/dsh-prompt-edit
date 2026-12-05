// Generated from src/typert.host.ts by build.js — do not edit directly.
import { z } from "zod";
import {
  DETACH_ID,
  PACKAGE_NAME,
  RESOLVE_ID,
  SERVICE_KEY,
  parseDetachOutcome,
  parseNonEmptyString,
  parseResolveOutcome,
  parseSeq,
  parseString,
} from "./contract.js";

export function strictCodec   (typeSymbol        , createSchema                    ) {
  const schema = createSchema();
  return {
    mode: "strict"         ,
    typeSymbol,
    create: () => schema,
    schema,
  };
}

const sessionIdSchema = z.unknown().transform((v) => parseNonEmptyString(v, "sessionId"));
const seqSchema = z.unknown().transform((v) => parseSeq(v, "seq"));
const textSchema = z.unknown().transform((v) => parseString(v, "text"));
const resolveResultSchema = z.unknown().transform(parseResolveOutcome);
const detachResultSchema = z.unknown().transform(parseDetachOutcome);

export const TYPERT = {
  package: PACKAGE_NAME,
  face: "host",
  schemas: [],
  invocations: [
    {
      id: RESOLVE_ID,
      service: SERVICE_KEY,
      namespace: SERVICE_KEY,
      method: "resolve",
      invocation: { kind: "direct" },
      parameters: [
        {
          name: "sessionId",
          wire: "sessionId",
          source: "json",
          codec: strictCodec("string", () => sessionIdSchema),
        },
        {
          name: "seq",
          wire: "seq",
          source: "json",
          codec: strictCodec("number", () => seqSchema),
        },
        {
          name: "text",
          wire: "text",
          source: "json",
          codec: strictCodec("string", () => textSchema),
        },
      ],
      result: strictCodec(`${RESOLVE_ID}:result`, () => resolveResultSchema),
      sourceLocation: { file: "lib/index.js", line: 1, column: 1 },
    },
    {
      id: DETACH_ID,
      service: SERVICE_KEY,
      namespace: SERVICE_KEY,
      method: "detach",
      invocation: { kind: "direct" },
      parameters: [
        {
          name: "sessionId",
          wire: "sessionId",
          source: "json",
          codec: strictCodec("string", () => sessionIdSchema),
        },
      ],
      result: strictCodec(`${DETACH_ID}:result`, () => detachResultSchema),
      sourceLocation: { file: "lib/index.js", line: 1, column: 1 },
    },
  ],
  model: { services: [], events: [], objects: [] },
};
