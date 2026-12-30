# Andamento da missão de precisão

Arquivo de retomada. Quem continuar deve ler este arquivo antes do histórico da conversa. O plano está em [PLANO_PRECISAO.md](../PLANO_PRECISAO.md). O andamento do teste anterior continua em [QA_PROGRESS.md](QA_PROGRESS.md).

- **Branch:** `feat/precisao`. A `main` não foi alterada.
- **Pontos de recuperação:** tags `precisao-inicio` (commit `16bfa72`) e `precisao-iphone-inicio` (antes das correções do teste no iPhone).
- **Arquivos de trabalho:** `qa-local/`, fora do Git. Guarda vídeos, transcrições, catálogo e medições. Não apague antes de terminar.

## Situação das etapas

| Etapa | Situação |
| --- | --- |
| 1 e 2. Auditoria e recuperação | Feitas |
| 3. TMDB real | [Feito](QA_TMDB_REAL.md) em 30/12/2026 |
| 4. Exportar diagnóstico | Feito e testado no computador |
| 5. Linha de base | [Feita](QA_BASELINE.md), com o catálogo local |
| 6 a 9. IA da Apple | [Comparada](QA_IA_COMPARISON.md). Rodou em 17 Reels no iPhone. Não superou as regras e não foi integrada |
| 10 a 12. Voz, som e idioma | [Medidos](QA_TRANSCRIPTION.md). Só o som entrou |
| 13. Transcrição da Apple | Compila. Depende do iPhone |
| 14. Confiança | Feita. Exige confirmação para salvar sozinho |
| 15. Aprendizado | Feito e testado no computador |
| 16 e 17. Erros em testes | Feito. 214 testes passam |
| 18. Reels inéditos | Dois grupos medidos, 67 e 35 Reels. **Já foram vistos: não servem mais como inéditos** |
| 19. iPhone | [Feito com 17 Reels](QA_IPHONE.md). O resto do [roteiro](../TESTES.md#roteiro-de-precisão-no-iphone) continua pendente |
| 20. Avaliação independente | Feita só no computador, com a resposta anotada antes |
| 21. Documentos | Feitos. Comece pelo [relatório final](QA_FINAL_REPORT.md) |

## Próxima ação

1. Instalar no iPhone o `CineShelf-precisao-6.ipa`, com as regras `2026.12.30-a`.
2. Medir com **Reels novos**. Os do [teste no iPhone](QA_IPHONE.md) já foram usados para corrigir as regras.
3. Conferir por que dois Reels do lote não vieram na exportação.
4. Erros que continuam: nome só em hashtag colada, pessoa que leva ao filme errado e obra descrita sem nome.
