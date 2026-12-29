# Editor de vídeo: divisão em partes e edição automática

Rota: `/videos/editor`. Fluxo diário: **importar o vídeo → processamento automático → baixar as partes**.

## Onde cada coisa acontece

| Etapa | Onde roda |
|---|---|
| Divisão, logo, numeração, legendas, narração e codificação | No navegador do usuário (WebCodecs, via `mediabunny`), pela mesma função do botão de exportar: `lib/videos/edit-video.ts` |
| Configurações e arquivo do logo | Servidor: Postgres (`video_auto_edit_settings`) e Vercel Blob (`videos/auto-edit/{usuário}/`) |

O vídeo **nunca é enviado ao servidor**, então a divisão não consome CPU, tempo de função nem armazenamento da Vercel, e não esbarra nos limites do Split-Screen (100 MB por arquivo e 300 s por função). Em troca, a aba precisa ficar aberta durante o processamento e as partes existem só nela até serem baixadas. A tela avisa antes de fechar.

## Regras

- **Cortes** (`lib/videos/split-parts.ts`): partes iguais e contíguas. Cada corte é ajustado para o início de um quadro (no máximo 0,1 s), para o mesmo quadro não aparecer em duas partes. O corte manual (Início/Fim) é respeitado: divide-se o trecho escolhido.
- **Fila** (`lib/videos/parts-queue.ts`): uma parte por vez. Uma falha não para as demais, e "Tentar novamente" refaz só a parte com erro, com a mesma edição das outras.
- **Logo**: a posição livre é salva como fração do espaço livre do quadro (`alignX`/`alignY`) e o tamanho como fração do quadro. Um logo encostado no canto continua no canto em vídeo vertical, quadrado ou horizontal.
- **Numeração** (`paintPartLabel`, em `lib/videos/video-text.ts`): a prévia e o vídeo final usam a mesma função. O texto é gravado nos quadros.
- **ZIP** (`lib/videos/parts-zip.ts`): sem compressão e sem copiar os vídeos para a memória. Limite de 4 GB no total.
- **Formato**: MP4 (H.264 + AAC). Se o navegador não codifica nesse formato, o editor já caía para WebM, e as partes seguem a mesma regra.

## Configurações por usuário

`GET/PUT/DELETE /api/videos/editor/settings` e `GET/PUT/DELETE /api/videos/editor/settings/logo`, sempre do usuário da sessão.

- Toda alteração é salva sozinha. `DELETE` restaura os padrões e apaga o logo.
- O servidor normaliza tudo (`normalizeAutoEditSettings`), e o logo é validado pelo conteúdo (PNG, JPG ou WebP, até 4 MB).
- Sem login o editor continua funcionando; as configurações só valem até fechar a página.
- Se a carga falhar, a tela avisa e **não salva**, para não sobrescrever o que está guardado.

## Publicação

Rodar `npm run db:migrate` (migração `0065_video_auto_edit_settings.sql`) **antes** do deploy. Nenhuma variável de ambiente nova.

## Testes

- `__tests__/lib/video-auto-edit-settings.test.ts`: rotas e SQL contra Postgres (PGlite).
- `__tests__/lib/video-parts.test.ts`: divisão, posição do logo, fila e ZIP.
- `__tests__/components/VideoAutoEdit.test.tsx`: fluxo da tela.
