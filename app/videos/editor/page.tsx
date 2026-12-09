import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { VideoEditor } from "@/components/videos/VideoEditor";
import { VIDEOS_CATEGORY, videoEditorTool } from "@/data/videos";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Editor de vídeo com corte, legendas automáticas e narração",
  description: videoEditorTool.description,
  path: videoEditorTool.path,
});

export default function VideoEditorPage() {
  return (
    <Container className="py-8 sm:py-10">
      <Breadcrumbs
        items={[
          { name: "Início", path: "/" },
          { name: VIDEOS_CATEGORY.shortName, path: VIDEOS_CATEGORY.path },
          { name: videoEditorTool.shortName, path: videoEditorTool.path },
        ]}
      />
      <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">{videoEditorTool.name}</h1>
      <p className="mt-2 text-sm text-zinc-600 sm:text-base">{videoEditorTool.description}</p>
      <div className="mt-6">
        <VideoEditor />
      </div>
    </Container>
  );
}
