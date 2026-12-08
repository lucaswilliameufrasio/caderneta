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

## v1.1 — o próximo bloco

### 1. Exportar CSV pela tela

O domínio já tem `toCsv`; falta o módulo nativo de compartilhamento
(`UIActivityViewController` no iOS, `Intent.ACTION_SEND` no Android) e o botão no histórico.

**Aceite:** compartilhar o CSV de um período e abrir o arquivo num leitor externo com as linhas
certas; sem permissão de armazenamento (share sheet não exige).

### 2. Reserva para o DAS

O MEI paga um valor fixo mensal. Uma tela de ajuste guarda o valor do DAS e o app mostra, no
comprovante, “DAS do mês: R$ X — coberto / faltam R$ Y” a partir do líquido do mês.

**Aceite:** configurar o valor, ver o estado no comprovante, e o cálculo do mês bater com o
`summarize` do domínio (teste).

### 3. Backup e restauração

Exportar o JSON dos turnos e importar de volta (file picker nativo), com validação e recusa de
arquivo inválido sem apagar o que já existe.

**Aceite:** exportar, limpar os dados, importar e recuperar os mesmos turnos; arquivo corrompido é
recusado com mensagem e nada é perdido.

### 4. Acessibilidade

- contraste já medido (verde/ink sobre branco e sobre papel);
- alvos de toque ≥ 44 pt (os atuais já são);
- rótulos de acessibilidade nos botões e campos (o renderer 0.4 não expõe `accessibilityLabel`;
  se continuar assim, registrar como lacuna do framework e usar texto visível);
- Dynamic Type: verificar se o `Text` do NitroUI escala com a fonte do sistema; se não, registrar.

**Aceite:** checklist com capturas em fonte grande (quando suportado) e leitura por TalkBack/VoiceOver
dos rótulos principais.

## v1.2 — distribuição e OTA

### 5. OTA com `pocket-ota`

O app ainda não tem o módulo `Ota` (o `RoletaDeBar` tem). Portar o módulo e o cliente
(`Modules/Ota`, `src/ota.ts`), pinar a chave pública fora do git (`src/ota-keys.ts` + exemplo) e
registrar o app `caderneta` no servidor.

**Aceite:** publicar uma versão que muda um texto, ver a faixa “baixada e verificada”, reabrir e
rodar o bundle novo; manifesto assinado recusado quando a chave não confere.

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
