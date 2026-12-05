# Comandos e regras refinadas — TonyMED (Versão 1.0 - 12/2026)

## Comandos
- **Realizar tarefas**: lê só o texto após `#CONDUTA`, `-CONDUTA`, `CONDUTA:`, `#CD` ou `CD:`; a evolução antes é só contexto.
- **/apagar**: apaga o texto (recuperável por 10 minutos). **/recuperar**: devolve o texto apagado. **/ajustar [instrução]**: ajusta o resultado gerado (última linha da caixa + Realizar tarefas). Também há chips Apagar / Recuperar / Ajustar.
- **Painel Médico solicitante** (nome, CNS, CRM): preenche APAC, LME, AIH, referência e demais documentos com identificação do médico.

## Regras de receita
- Fonte maior, nome da medicação em negrito, mais espaço; formato `1- LOSARTANA 50MG ----- CONTÍNUO.`
- Uso contínuo = CONTÍNUO; prazo definido = só a quantidade (`21CPS`) e orientação com dias (`TOMAR 01 COMPRIMIDO DE 08/08 HORAS POR 7 DIAS.`).
- Máx. 10 medicações por receita; data, cidade e estado mais abaixo.
- Uma receita por via de administração (oral, endovenosa, intramuscular, inalatória, subcutânea), mesmo com uma só medicação.
- Receita especial: mesmo padrão da simples (5 por folha), mesmo por dias.

## Regras de APAC / SUS
- Dentro do PDF da APAC, cada dado no seu campo. Justificativa até 2 frases, sem medicações, com indicação do exame.
- Código SUS (SIGTAP) sempre: exames solicitados, APAC e AIH (`NOME - SUS 00.00.00.000-0`). Pletismografia: `CÓDIGO: 0211010022` duas linhas abaixo. Se não houver certeza do código, não inventar: vai para "pendências".
- TRM-TB: observações abaixo da linha.

## Transcrição de exames
Formato: `# EXAMES DESTA INTERNAÇÃO:` → `1 - EXAMES LABORATORIAIS:` (uma linha por data, data no início, siglas separadas por " / ", painéis como gasometria entre colchetes) → `2 - EXAMES DE IMAGEM/OUTROS:` (NOME DD/MM/AAAA: achados e conclusão). Fiel, sem interpretar, [ilegível], ordem cronológica.

## Assistentes e temas
HC-UFG (verde), HDT (amarelo, em preparação), Reumatologia (azul; receita, receita especial e pedido de exames com cabeçalho e imagem próprios), Transcrição (branco).
