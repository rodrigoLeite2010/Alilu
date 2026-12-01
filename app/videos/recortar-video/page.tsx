import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { VideoClipEditor } from "@/components/videos/VideoClipEditor";
import { VIDEOS_CATEGORY, videoClipsTool } from "@/data/videos";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Recortar vídeo online pela linha do tempo",
  description: videoClipsTool.description,
  path: videoClipsTool.path,
});

export default function VideoClipsPage() {
  return (
    <Container className="py-8 sm:py-10">
      <Breadcrumbs items={[
        { name: "Início", path: "/" },
        { name: VIDEOS_CATEGORY.shortName, path: VIDEOS_CATEGORY.path },
        { name: videoClipsTool.name, path: videoClipsTool.path },
      ]} />
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">{videoClipsTool.name}</h1>
      <p className="mt-2 text-sm text-zinc-600 sm:text-base">{videoClipsTool.description}</p>
      <div className="mt-6">
        <VideoClipEditor />
      </div>
    </Container>
  );
}
