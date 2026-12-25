# Roadmap

O que ficou para as próximas sessões, em ordem, com critério de aceitação. O escopo da v1 e as
regras de negócio estão em [`spec.md`](./spec.md).

## v1 — entregue

- lançar turno (bruto, km, horas, combustível, outros) e ver líquido do dia, por km e por hora;
- últimos lançamentos do dia e barras dos últimos 7 dias;
- identidade “comprovante”, ícone e splash gerados pelo `sinete`;
- módulo nativo `Storage` (Swift/Kotlin) com escrita atômica;
- id `com.lucaswilliameufrasio.caderneta`, Android release e iOS validado no simulador;
- 11 testes de domínio, `typecheck` limpo, `sinete verify` 11/11.

## v1.1 — entregue

### 1. Exportar CSV pela tela

`Modules/Transfer` compartilha arquivo pelo share sheet (Android: `FileProvider` em
`cache/share` + `ACTION_SEND` com `ClipData` para o grant; iOS: `UIActivityViewController`).
O botão **CSV 7 DIAS** fica no cabeçalho do histórico e compartilha `caderneta-7-dias.csv`
com a saída do `toCsv` (teste de unidade cobre cabeçalho e linha).

**Validado:** no emulador o share sheet abre com `caderneta-7-dias.csv`, sem pedir permissão
de armazenamento; 0 `Permission Denial` no log depois do `ClipData`.

### 2. Reserva para o DAS

A tela **AJUSTES** guarda o valor em `das` no `Storage`; o comprovante ganhou a linha
`DAS DO MÊS` (`coberto` ou `faltam R$ Y`, pelo líquido do mês) e os Ajustes mostram líquido
do mês, DAS e situação.

**Validado:** salvar 76,90 com líquido do mês de R$ 215 → `coberto`; apagar os turnos →
`faltam R$ 76,90`. `inMonth`/`dasStatus` cobertos por teste, incluindo
`summarize(inMonth(...)).netCents`.

### 3. Backup e restauração

**EXPORTAR BACKUP** compartilha `caderneta-backup.json` (o mesmo JSON do Storage);
**IMPORTAR BACKUP** abre o seletor de documentos (`ACTION_OPEN_DOCUMENT` /
`UIDocumentPickerViewController`), valida com `parseBackup` (qualquer linha malformada recusa
o arquivo inteiro) e só então substitui os turnos. **APAGAR DADOS** pede confirmação no
próprio botão. `MainActivity` encaminha `onActivityResult` ao `TransferHost`.

**Validado no emulador:** exportar → apagar (R$ 195 → R$ 0) → importar → R$ 195 com 2 turnos;
arquivo com `{oops` recusado com “arquivo inválido — nada foi alterado” e dados intactos.

### 4. Acessibilidade

- **Contraste:** `accent` foi para `#6B2F05` (5,33:1 no branco, 4,76:1 no papel) e `danger`
  para `#6D0F0C` (5,24:1 / 4,68:1) — os valores antigos (âmbar 2,19:1 e vermelho 2,22:1)
  reprovavam AA; `ink`, `brand` e `inkSoft` seguem ≥ 5,5:1.
- **Alvos de toque:** botões com 48 pt (ação principal) ou 44 pt (chips AJUSTES/VOLTAR/CSV) e
  campos com padding vertical de 12 pt (≥ 44 pt de altura).
- **Rótulos:** o renderer do NitroUI 0.8.0 **continua sem `accessibilityLabel`/`accessibilityRole`** —
  lacuna registrada; os controles usam texto visível (LANÇAR, CSV 7 DIAS, AJUSTES…). Leitura
  por TalkBack **não exercitada** nesta sessão (emulador headless sem TalkBack).
- **Dynamic Type:** o `Text` do NitroUI escala com `font_scale` do sistema (verificado em
  1,5×). Limitações vistas em 1,5×: o gráfico da semana (altura fixa) sobrepõe os rótulos dos
  dias e o `TextInput` corta a linha do valor — ambos registrados para a próxima passada.
- Capturas: o comprovante com a linha do DAS, Ajustes, share sheet, seletor e importação
  foram inspecionados no emulador durante a validação (não versionadas).

Checklist da v1.1: `bun test src/domain` **17/17**, `bun run typecheck` limpo, `sinete verify`
**11/11**, build release Android instalado e exercitado no emulador `bar_phone` (API 35).

## v1.2 — distribuição e OTA

### 5. OTA com `pocket-ota`

**Código entregue; falta o servidor publicado.** O módulo é o `Modules/Ota`, sobre o
`OTABundleProvider` do NitroUI 0.8.0, sem patch no runtime. Servidor e chave ficam em
`src/ota-local.ts`, fora do git; vazio, o app não faz requisição.

**Validado em 2026-12-24** com um pocket-ota descartável, no simulador iOS 27 e no emulador Android
(API 35), builds release:

- versão nova baixada, faixa mostrada e bundle novo aberto;
- bundle que quebra ao abrir: descartado, app volta ao embutido e não baixa a mesma versão de novo;
- manifesto assinado com outra chave: recusado, app segue na versão que tinha;
- toque em “Reabrir agora” exercitado só no Android.

**Falta:** pocket-ota acessível pela internet, o app `caderneta` registrado nele e a chave pública no
build de loja.

### 6. Release de loja com `mobile-release`

Keystore de release próprio, `release.toml` do CLI, AAB assinado e faixa interna na Play. O id já é
próprio; o APK atual é debug e não serve para loja.

**Aceite:** AAB assinado instalado pela faixa interna; `sinete verify` verde com a versão publicada.

## Validação com usuários

Cinco entregadores/mototaxistas usando por uma semana, sem instrução além da tela. Medir:

- quantos voltam no **segundo dia** (o critério que importa);
- quantos lançamentos por dia;
- o que tentaram fazer e não conseguiram (a próxima feature sai daqui, não da nossa cabeça).

## Dívidas fora do app

- **Cota do GitHub**: um consumidor desconhecido queima ~5.000/hora em rajadas; o shim do `gh-spy`
  está instalado no tirion e no Linux, mas ainda não pegou. Rotacionar o token é o próximo passo.
- **i18n**: o manifesto declara `en`/`pt-BR`, mas a UI da v1 é só pt-BR (os catálogos estão vazios).
  Decisão: pt-BR só até existir público que peça inglês; aí entra o catálogo de verdade.
