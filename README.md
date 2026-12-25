# Caderneta

**Quanto sobra de verdade no fim do turno.** Um app Android offline para entregador, mototaxista e
motorista de aplicativo lançar o dia e ver o líquido — não o bruto.

<p align="center">
  <img src="./docs/android.png" width="290" alt="Android: comprovante do dia com R$ 115,00 líquidos, bruto R$ 150,00, custos R$ 35,00, R$ 1,44/km, R$ 19,17/h, 80,0 km, o lançamento de 00:54 e o gráfico da semana" />
  &nbsp;&nbsp;
  <img src="./docs/ios.png" width="290" alt="iOS: a mesma tela no simulador, com o comprovante zerado e o formulário de lançar turno" />
</p>

## Para que serve

- **Fechar o turno:** lançar quanto entrou, quanto gastou, os quilômetros e as horas, e ver o que sobrou.
- **Comparar turnos:** saber se o dia pagou bem por quilômetro e por hora.
- **Acompanhar o DAS:** ver se o líquido do mês já cobre o valor do MEI.
- **Guardar os dados:** exportar os últimos 7 dias em CSV ou fazer um backup de todos os turnos.

## O que resolve

Quem dirige por aplicativo sabe o bruto; combustível, manutenção e o DAS saem do mesmo bolso. A
caderneta faz a conta que ninguém faz de cabeça:

- **líquido do dia** = bruto − combustível − outros;
- **por km** e **por hora**, para comparar turnos e recusar corrida que não paga;
- **últimos lançamentos** do dia, com hora e custo;
- **semana** em barras, com o total dos últimos 7 dias;
- **DAS do mês**: o valor fixo do MEI fica guardado em AJUSTES e o comprovante mostra coberto ou
  quanto falta, pelo líquido do mês;
- **CSV dos últimos 7 dias** pelo botão no histórico, pelo compartilhamento do sistema;
- **backup e restauração**: exporta os turnos em JSON e importa de volta pelo seletor de arquivos;
  arquivo inválido é recusado sem tocar nos dados;
- sem conta e sem login: os dados ficam no aparelho e nunca são enviados. A única rede que o app
  sabe usar é a busca de atualização, desligada enquanto nenhum servidor for configurado;
- dinheiro em centavos, formatação brasileira (`1.234,56`), dia local do aparelho.

## Por que "Caderneta"?

**Caderneta** é o caderno de capa dura onde quem trabalha na rua anota o que entrou e o que saiu no
dia — combustível, almoço, manutenção. O app é essa caderneta com a conta feita: o nome é o objeto,
não o software. A identidade visual segue a mesma ideia: a tela inteira é um **comprovante**, com
carimbo, papel e a borda rasgada do recibo no ícone.

## Estado

| | |
|---|---|
| Android | build release instalado e exercitado no emulador (inclui CSV, DAS e backup); APK no [release v1.1.0](../../releases) |
| iOS | compilado e validado no simulador (iPhone 18 Pro Max / iOS 27, Xcode 27) — sem assinatura |
| Testes | **17 testes de domínio** (`bun test`) e `typecheck` limpo |
| Identidade | `sinete verify`: **11/11** superfícies (nome, ids, versão, i18n) |
| Pacote | `com.lucaswilliameufrasio.caderneta` |

O APK usa a chave de **debug**: instala por sideload, não serve para a Play. Para loja: keystore de
release, AAB e o id acima.

## Rodar

Projeto criado com a CLI oficial (`bunx create-nitro-ui`). Requer Bun, Xcode (iOS) e o SDK Android.

```sh
bun install
bun run start                                    # dev server
bun run nitro-ui android --device <serial> --release
bun run typecheck
bun test src/domain
sinete verify .                                  # identidade
```

Para ligar a atualização, preencha `src/ota-local.ts` (criado por `scripts/ota-local.sh` e ignorado
pelo git) com o endereço de um [pocket-ota](https://github.com/lucaswilliameufrasio/pocket-ota) e a
chave pública dele. Vazio, o app não faz nenhuma requisição.

## Estrutura

- `src/domain/ledger.ts` — a conta: centavos, líquido, por km/hora, dia local, mês/DAS, CSV,
  leitura validada de backup, e os testes;
- `src/App.tsx` — o comprovante e a tela de ajustes na identidade própria (`src/theme.ts`);
- `Modules/Storage` — módulo Nitro com leitura/escrita síncrona de um JSON no diretório privado do
  app (Swift e Kotlin), escrita atômica;
- `Modules/Transfer` — módulo Nitro de compartilhamento de arquivo (CSV e backup) e seletor de
  arquivo (restauração), via share sheet/`FileProvider` no Android e `UIActivityViewController`/
  `UIDocumentPicker` no iOS;
- `Modules/Ota` — baixa, confere assinatura e hash, guarda e abre o bundle novo; volta ao embutido
  se o novo quebrar;
- `assets/mark.svg` — o recibo; `sinete icons`/`sinete splash` geram ícone, catálogo iOS e tema
  Android 12;
- `sinete-app.toml` — identidade do app, conferida pelo `sinete`;
- `docs/spec.md` — problema, público, regras de negócio e critérios de aceitação.

## O que ainda não existe

Servidor de atualização publicado e release de loja (bloco v1.2), além das lacunas de acessibilidade anotadas no roadmap
(`accessibilityLabel` não exposto pelo renderer do NitroUI 0.8.0; gráfico da semana com altura fixa sobrepõe
os rótulos em fonte 1,5×; `TextInput` corta a linha em fonte grande). A ordem, o porquê e o critério
de aceitação de cada um estão no [`docs/roadmap.md`](./docs/roadmap.md); o escopo da v1 está no
[`docs/spec.md`](./docs/spec.md).

## Licença

MIT.
