/**
 * Catálogo da categoria "Vídeos".
 *
 * Mantido separado de data/categories.ts pelo mesmo motivo de
 * data/instagram.ts e data/lotteries.ts: esta categoria vive em uma URL
 * própria (/videos), fora de /utilitarios/[categoria]/[ferramenta] — mas
 * por um motivo ADICIONAL, específico desta categoria: toda ferramenta de
 * data/categories.ts é 100% client-side (a própria descrição de cada
 * categoria enfatiza "no navegador", "sem enviar ao servidor"); o editor
 * de vídeo ENVIA os dois arquivos ao servidor (Vercel Blob + FFmpeg), o
 * que quebraria essa promessa se vivesse no mesmo registro. Nome,
 * descrição e URLs ficam centralizados aqui — nenhum componente deve
 * duplicá-los.
 */

export const VIDEOS_CATEGORY = {
  id: "videos",
  name: "Vídeos",
  shortName: "Vídeos",
  path: "/videos",
  title: "Ferramentas de vídeo",
  subtitle: "Corte um vídeo, aplique seu logo ou combine dois clipes em split-screen.",
  description:
    "Edite vídeos com corte por tempo e marca d’água ou combine dois clipes em split-screen.",
  metaTitle: "Editor de Vídeo Grátis com Corte, Marca d’Água e Split-Screen | ALILU",
  metaDescription:
    "Corte trechos, aplique seu logo como marca d’água ou combine dois clipes em split-screen. Edite vídeos grátis e sem cadastro.",
  icon: "film",
} as const;

export interface VideoTool {
  id: string;
  name: string;
  shortName: string;
  path: string;
  description: string;
  icon: string;
  status: "ativo" | "em-breve";
  /** Disponibilidade no catálogo não implica indexação de uma área com login. */
  indexable: boolean;
}

export const videoEditorTool = {
  id: "editor",
  name: "Editor de vídeo",
  shortName: "Editor de vídeo",
  path: "/videos/editor",
  description: "Corte ou divida vídeos em partes numeradas, com seu logo aplicado em todas. Gere legendas do áudio, narração em português brasileiro e texto.",
  icon: "scissors",
  status: "ativo",
  indexable: true,
} satisfies VideoTool;

export const videoClipsTool = {
  id: "recortar-video",
  name: "Recortar vídeo",
  shortName: "Recortar vídeo",
  path: "/videos/recortar-video",
  description: "Navegue pela linha do tempo, marque vários trechos e baixe cada clipe separadamente.",
  icon: "scissors",
  status: "ativo",
  indexable: true,
} satisfies VideoTool;

export const videoTools: VideoTool[] = [
  videoEditorTool,
  videoClipsTool,
  {
    id: "editor-split-screen",
    name: "Editor de Vídeo Split-Screen",
    shortName: "Split-Screen",
    path: "/videos/editor-split-screen",
    description:
      "Combine um vídeo principal com um vídeo complementar em split-screen — corte trechos, repita o complementar em loop e escolha o áudio. Baixe pronto para Reels, Shorts e TikTok.",
    icon: "columns",
    status: "ativo",
    indexable: true,
  },
  {
    id: "imagem-para-video",
    name: "Imagem para Vídeo com IA",
    shortName: "Imagem → Vídeo IA",
    path: "/videos/imagem-para-video",
    description:
      "Envie uma imagem, descreva o movimento e gere um vídeo curto com IA (Runway). Usa Créditos de IA da Alilu — o custo aparece antes de gerar.",
    icon: "video",
    status: "ativo",
    indexable: false,
  },
  {
    id: "importar-instagram",
    name: "Importar do Instagram",
    shortName: "Importar do Instagram",
    path: "/videos/importar-instagram",
    description:
      "Cole o link de um Reel, vídeo ou foto pública do Instagram (seu ou com autorização) e importe para usar no Split-Screen, publicar no Reels ou baixar.",
    icon: "instagram",
    status: "ativo",
    indexable: false,
  },
  {
    id: "importar-youtube",
    name: "Baixar e importar do YouTube",
    shortName: "Baixar do YouTube",
    path: "/videos/importar-youtube",
    description:
      "Cole vários links de vídeos ou Shorts autorizados para baixar em MP4. Consulte a prévia ou importe um arquivo para editar no Split-Screen.",
    icon: "youtube",
    status: "ativo",
    indexable: false,
  },
];

export function getVideoToolByPath(path: string): VideoTool | undefined {
  return videoTools.find((tool) => tool.path === path);
}
