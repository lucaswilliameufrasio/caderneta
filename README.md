# Caderneta

**Quanto sobra de verdade** no fim do turno. Um app Android, offline, para entregador e motorista de
aplicativo lançar o dia e ver o líquido — não o bruto.

<p>
  <img src="./docs/lancamento.png" width="300" alt="Comprovante do dia: R$ 115,00 líquidos, bruto R$ 150,00, custos R$ 35,00, R$ 1,44/km, R$ 19,17/h, 80,0 km, o lançamento e o gráfico da semana" />
</p>

## Identidade

A Caderneta não usa o design system dos toys. O produto é uma conta de trabalho, e a tela inteira
imita um **comprovante**: papel neutro, tinta verde-garrafa, carimbo âmbar, campos com linha em vez
de caixa arredondada, botão retangular. O símbolo é um recibo com a borda rasgada e a linha do
líquido — gerado pelo `sinete icons`/`sinete splash` a partir de `assets/mark.svg`.

## O que ele resolve

Quem dirige por aplicativo sabe o bruto; combustível, manutenção e DAS saem do mesmo bolso. A
Caderneta faz a conta que ninguém faz de cabeça: **bruto − custos**, por km e por hora, no dia e nos
últimos 7 dias.

- sem conta, sem login, sem servidor: os dados ficam no aparelho;
- dinheiro em centavos, formatação brasileira (`1.234,56`);
- dia local do aparelho, para o turno da madrugada não cair no dia seguinte.

## Estado

- v1 funcionando no emulador Android (release), com persistência entre aberturas;
- **11 testes de domínio** (`bun test`) e `typecheck` limpo;
- `sinete verify`: **11/11** superfícies de identidade concordam;
- iOS: projeto compila, sem assinatura/conta de desenvolvedor.

O que ainda não existe: exportar CSV pela tela, gráficos, lembrete de DAS, backup e iOS assinado.
O escopo e os critérios estão em [`docs/spec.md`](./docs/spec.md).

## Rodar

Projeto criado com a CLI oficial (`bunx create-nitro-ui`). Requer Bun, Xcode (iOS) e o SDK Android.

```sh
bun install
bun run start                  # dev server
bun run nitro-ui android --device <serial> --release
bun run typecheck
bun test src/domain
sinete verify .                # identidade (nome, ids, versão, i18n)
```

## Estrutura

- `src/domain/ledger.ts` — a conta (centavos, líquido, por km/hora, dia local, CSV) e seus testes;
- `src/App.tsx` — a tela única, na identidade “comprovante” (`src/theme.ts`);
- `Modules/Storage` — módulo Nitro com leitura/escrita síncrona de um JSON no diretório privado do
  app (Swift e Kotlin), escrita atômica;
- `sinete-app.toml` — identidade do app, conferida pelo `sinete`.

## Licença

MIT.
