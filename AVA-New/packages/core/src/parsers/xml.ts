import { XMLParser } from "fast-xml-parser";
import { EpubError } from "../errors.js";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  removeNSPrefix: true,
  trimValues: true,
  parseTagValue: false
});

export function parseXml(xml: string): Record<string, unknown> {
  try {
    return parser.parse(xml) as Record<string, unknown>;
  } catch (error) {
    throw new EpubError(
      "INVALID_XML",
      error instanceof Error ? error.message : "Could not parse XML"
    );
  }
}
