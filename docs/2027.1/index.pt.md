# Arquitetura de Sistemas — 2027.1 { #system-architecture-20271 }

## Informações { #information }

| | Turma A | Turma B |
|:--|:--|:--|
| **Professor** | Humberto Sandmann<br>[:simple-github:](https://github.com/hsandmann){ target="_blank" title="GitHub: hsandmann" } [:material-email:](mailto:humbertors@insper.edu.br "humbertors@insper.edu.br") | Tiago Augusto Orcajo Demay Cordeiro<br>[:simple-github:](https://github.com/TiagoDemay){ target="_blank" title="GitHub: TiagoDemay" } [:material-email:](mailto:TiagoAODC@insper.edu.br "TiagoAODC@insper.edu.br") |
| **Monitor** | *A definir* | *A definir* |
| **Aulas** | seg. 16h30–18h30<br>qua. 16h30–18h30 | seg. 14h15–16h15<br>qua. 14h15–16h15 |
| **Atendimento** | *A definir* | *A definir* |

## Estudantes { #students }

As listas das turmas A e B serão publicadas aqui.

## Nota { #grade }

$$
\text{Final Grade} = \left\{\begin{array}{lll}
    \text{Individual} \geq 5 \bigwedge \text{Team} \geq 5 &
    \implies &
    \displaystyle \frac{ \text{Individual} + \text{Team} } {2}
    \\
    \\
    \text{Otherwise} &
    \implies &
    \min\left(\text{Individual}, \text{Team}\right)
    \end{array}\right.
$$

```python exec="1" html="1"
--8<-- "docs/2027.1/grade.py"
```

1. **Exercícios** (individuais): sete exercícios — estimativas, relatório de teste de carga, cache e banco de dados, orientado a eventos, autoscaling no Kubernetes, design no playground e documento de design — cada um avaliado com um conceito (A–I) e uma rubrica. Pesos e regras estão na [página de exercícios](exercises/index.md).

1. **Quizzes**: três quizzes; o menor é descartado e a nota é a média dos dois melhores:

    $$
    \text{Quizzes} = \frac{\text{Q}_1 + \text{Q}_2 + \text{Q}_3 - \min(\text{Q}_1, \text{Q}_2, \text{Q}_3)}{2}
    $$

1. **Provas**: uma prova intermediária e uma prova final, individuais, cobrindo as aulas e os labs. Parte de cada prova é uma questão curta de system design no formato do [método da entrevista](classes/intro/interview-framework/index.md).

1. **Projeto em equipe**: equipes de **2 ou 3 estudantes** constroem, medem, quebram de propósito e defendem um sistema, em nove marcos (documento de design, caminho principal, escala e cache, assíncrono e resiliência, Kubernetes + CI/CD, campanha de testes de carga, game day de caos, relatório de custos, apresentação). A nota da equipe é a mesma para todos os membros. Detalhes na [página do projeto](exercises/project/index.md).

    !!! warning "Inscrição das equipes"

        :fontawesome-regular-calendar: Prazo: fim da **semana 3** (data na [página de planejamento](planning.md#week-by-week)).

        :material-account-group: Equipes de 2 a 3 membros, um repositório GitHub por equipe, documentação no GitHub Pages.

!!! danger "PROVA ORAL"

    **TODAS AS NOTAS** desta disciplina estão sujeitas a uma prova oral para validação. Se o resultado da prova oral for negativo, aquela nota específica será **ZERADA**.

!!! info "Uso de ferramentas de IA"

    Ferramentas de IA são permitidas e fazem parte da disciplina (as aulas 13 e 14 e o lab 13 tratam de construir com elas). Você é responsável por cada linha e cada número que entrega; as medições precisam vir de execuções que você fez. As regras estão na [página de exercícios](exercises/index.md#use-of-ai-tools).

## Planejamento { #planning }

A [página de planejamento](planning.md) traz a história da disciplina, o mapa das aulas e dos labs e o plano semana a semana.

## Calendário { #calendar }

As datas serão publicadas quando o calendário acadêmico do Insper para 2027.1 sair; até lá as semanas da [página de planejamento](planning.md#week-by-week) são relativas.

## Repositórios { #repositories }

Repositório da disciplina (código dos labs e projetos iniciais): [repo-classes/pma271](https://github.com/repo-classes/pma271){:target="_blank"} *(a ser publicado)*.
