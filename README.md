# Laboratório de JWT e Renovação de Token

Projeto pessoal de estudo sobre autenticação com dois tokens de papéis
diferentes: acesso curto e assinado, renovação longa com rotação e
detecção de reuso.

**Demonstração:** https://lowm1nt.github.io/jwt-refresh-lab/

## O que faz

- **Token de acesso (JWT, 15 minutos):** cabeçalho, carga e assinatura
  HMAC-SHA256 com o módulo `crypto` do Node, sem dependência externa.
  A validação confere a assinatura com comparação em tempo constante
  (`timingSafeEqual`) e o prazo, sem consultar o servidor.
- **Token de renovação (opaco, 7 dias):** identificador aleatório
  guardado no servidor, ligado a uma família de tokens daquela entrada.
- **Rotação:** cada renovação gasta o token apresentado e emite outro,
  mantendo a mesma família.
- **Detecção de reuso:** se um token já gasto aparecer de novo, é sinal
  de que alguém copiou o token. A família inteira é revogada, inclusive
  o token mais novo, e a pessoa precisa entrar de novo.
- **Saída:** revoga a família do token apresentado.
- Relógio e gerador de identificadores injetáveis, para testar prazo e
  rotação sem esperar o tempo passar.

## Como rodar

```bash
npm test          # 14 testes com o runner nativo do Node
npm run exemplo   # entrada, renovação e reuso detectado no terminal
```

A página em `web/` é uma simulação no navegador da mesma regra, para
ver a rotação e a revogação acontecendo. Ela não assina token de
verdade: a assinatura real está em `src/tokens.js`.

## O que foi aprendido

- Token de acesso curto limita o estrago de um vazamento a minutos, e
  a assinatura dispensa consulta ao servidor em cada requisição.
- Quem guarda o estado é o token de renovação. Sem ele, revogar uma
  sessão seria impossível antes do prazo do acesso acabar.
- Rotação sozinha não basta: o ganho aparece quando o reuso do token
  gasto é tratado como sinal de cópia e derruba a família inteira.
- Comparar assinatura com igualdade comum vaza tempo de resposta; a
  comparação precisa ser em tempo constante.
- Segredo curto e prazo de renovação menor que o do acesso são erros de
  configuração que vale recusar na construção do serviço.

Projeto de estudo, sem dado real e sem uso em produção.
