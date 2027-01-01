import { widgetLoaderScript } from "@/lib/widget-theme";

export function GET() {
  return new Response(widgetLoaderScript(), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
