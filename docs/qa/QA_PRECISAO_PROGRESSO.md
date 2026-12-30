# Andamento da missão de precisão

Arquivo de retomada. Quem continuar deve ler este arquivo antes do histórico da conversa. O plano está em [PLANO_PRECISAO.md](../PLANO_PRECISAO.md). O andamento do teste anterior continua em [QA_PROGRESS.md](QA_PROGRESS.md).

- **Branch:** `feat/precisao`. A `main` não foi alterada.
- **Ponto de recuperação:** tag `precisao-inicio` (commit `16bfa72`).
- **Arquivos de trabalho:** `qa-local/`, fora do Git. Guarda vídeos, transcrições, catálogo e medições. Não apague antes de terminar.

## Situação das etapas

| Etapa | Situação |
| --- | --- |
| 1. Auditoria | Feita. 164 testes passavam antes de qualquer mudança |
| 2. Ponto de recuperação | Feito |
| 3. TMDB real | **Falta a chave**, que só o dono do projeto pode criar. As ferramentas já aceitam `.env.local` |
| 4. Exportar diagnóstico | Feito e testado no computador. Falta tocar no botão no iPhone |
| 5. Linha de base | Em andamento, com o catálogo local |
| 6 a 9. IA da Apple | Código nativo compila para iPhone (iOS 16.4 ou mais novo). A IA não existe no Windows nem no Mac do GitHub, então a comparação depende do iPhone. A tela de teste está pronta. A IA não participa de nenhuma decisão |
| 10. Modelo de voz maior | Em andamento, só nos Reels sem conclusão |
| 11. Comparação por som | Escrita e testada, ainda desligada |
| 12. Idioma | Medido: fica o automático |
| 13. Transcrição da Apple | Compila. O Mac do GitHub não consegue baixar o pacote de português, então depende do iPhone |
| 14. Confiança | Pendente |
| 15. Aprendizado | Feito e testado no computador |
| 16. Erros em testes | Pendente |
| 17. Testes completos | A cada mudança |
| 18. Reels inéditos | Sendo reunidos. **Não medir antes da versão final** |
| 19. iPhone | Depende do dono do projeto |
| 20 e 21. Avaliação final e documentos | Pendente |

## Bloqueios

1. Sem chave do TMDB, a busca é feita em um catálogo local com códigos e popularidade reais, mas sem sinopses, votos e palavras-chave.
2. Sem iPhone, nada que dependa da IA ou da transcrição da Apple pode ser medido.
