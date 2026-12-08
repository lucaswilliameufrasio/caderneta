# Caderneta — especificação

## Problema

Quem trabalha de moto ou carro por aplicativo sabe quanto entrou, não quanto sobrou. Combustível,
manutenção e o DAS do MEI saem do mesmo bolso, e os apps de gestão existentes são feitos para a
frota, não para quem dirige. O resultado é uma conta feita de cabeça no fim do dia — e uma surpresa
no fim do mês.

## Público

Entregador, mototaxista e motorista de aplicativo autônomo no Brasil. Android é o aparelho de
trabalho; o app precisa funcionar **offline**, em celular modesto e com uma mão.

## v1 — o que entra

- lançar um turno: bruto, km, horas, combustível e outros custos;
- ver **líquido do dia**, líquido por km e por hora;
- últimos lançamentos do dia, com hora e líquido por km;
- total dos últimos 7 dias;
- tudo gravado no aparelho, sem conta e sem servidor;
- pt-BR, moeda brasileira.

## v1 — o que fica de fora

- login, sincronização e backup em nuvem;
- gráficos e comparação entre semanas (v2);
- lembrete de DAS e imposto estimado (v2);
- exportar CSV (a função existe no domínio, a tela ainda não usa);
- iOS com assinatura; o projeto compila, mas a distribuição é Android.

## Regras de negócio

1. `líquido = bruto − combustível − outros`. Manutenção e depreciação entram em “outros”.
2. `por km = líquido / km` e `por hora = líquido / horas`; divisor zero devolve zero, nunca `NaN`.
3. O dia é o **dia local** do aparelho (um turno às 23:50 pertence àquele dia).
4. Dinheiro é sempre inteiro em centavos; a digitação aceita `12,50`, `1.234,56`, `1234` e `12.50`.
5. O arquivo é local e sobrevive a atualização do app; corromper o arquivo não derruba a tela.
6. Sem backend: nenhum dado sai do aparelho.

## Critérios de aceitação (observáveis)

1. Lançar 150 bruto, 80 km, 6 h, 30 de combustível e 5 de outros mostra **R$ 115,00**, **R$ 1,44/km**,
   **R$ 19,17/h** e **80,0 km** — conferido por teste de domínio e no aparelho.
2. Fechar e reabrir o app mantém o lançamento e o resumo.
3. `12,50` vira R$ 12,50; `1.234` vira R$ 1.234,00; texto vazio não lança e mostra uma mensagem.
4. `sinete verify` passa em 11/11 superfícies.
5. `bun test` do domínio passa; `bun run typecheck` limpo.

## Decisões

- **Android-first**: é onde dá para distribuir de graça (APK no GitHub Releases) e onde está o
  público; iOS fica pronto no projeto, sem conta paga.
- **Sem backend**: o valor do app é a conta, não a conta do usuário; menos superfície, menos risco.
- **Módulo nativo próprio** (`Modules/Storage`): o framework não traz persistência; um arquivo JSON
  síncrono é suficiente para alguns kilobytes e não puxa banco.
- **Um arquivo por instalação**, chave `shifts`; migração de formato entra quando houver v2.
- **Identidade própria**: “comprovante de trabalho” — papel neutro, verde-garrafa, carimbo âmbar,
  recibo com borda rasgada. Não herda o design system dos toys, porque é outro produto e outro
  público.
