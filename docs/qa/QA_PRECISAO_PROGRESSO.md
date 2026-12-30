# Andamento da missão de precisão

Arquivo de retomada. Quem continuar deve ler este arquivo antes do histórico da conversa. O plano está em [PLANO_PRECISAO.md](../PLANO_PRECISAO.md). O andamento do teste anterior continua em [QA_PROGRESS.md](QA_PROGRESS.md).

- **Branch:** `feat/precisao`. A `main` não foi alterada.
- **Ponto de recuperação:** tag `precisao-inicio` (commit `16bfa72`).
- **Arquivos de trabalho:** `qa-local/`, fora do Git. Guarda vídeos, transcrições, catálogo e medições. Não apague antes de terminar.

## Situação das etapas

| Etapa | Situação |
| --- | --- |
| 1 e 2. Auditoria e recuperação | Feitas |
| 3. TMDB real | **Falta a chave**, que só o dono do projeto pode criar |
| 4. Exportar diagnóstico | Feito e testado no computador |
| 5. Linha de base | [Feita](QA_BASELINE.md), com o catálogo local |
| 6 a 9. IA da Apple | [Pronta para comparar](QA_IA_COMPARISON.md). Depende do iPhone. Não integrada |
| 10 a 12. Voz, som e idioma | [Medidos](QA_TRANSCRIPTION.md). Só o som entrou |
| 13. Transcrição da Apple | Compila. Depende do iPhone |
| 14. Confiança | Feita. Exige confirmação para salvar sozinho |
| 15. Aprendizado | Feito e testado no computador |
| 16 e 17. Erros em testes | Feito. 203 testes passam |
| 18. Reels inéditos | Dois grupos medidos, 67 e 35 Reels. **Já foram vistos: não servem mais como inéditos** |
| 19. iPhone | **Não feito**. O [roteiro](../TESTES.md#roteiro-de-precisão-no-iphone) está pronto |
| 20. Avaliação independente | Feita só no computador, com a resposta anotada antes |
| 21. Documentos | Feitos. Comece pelo [relatório final](QA_FINAL_REPORT.md) |

## Próxima ação

1. Colocar a chave do TMDB em `.env.local` e rodar `npx tsx scripts/qa/evaluate.mts tmdb-real --tmdb`.
2. Instalar o `.ipa` novo e rodar **Ajustes → Teste da IA do iPhone**.
3. Só integrar a IA se ela superar as regras. Depois, medir com Reels inéditos novos.
