# System Architecture — 2027.1

## Information

| | Class A | Class B |
|:--|:--|:--|
| **Instructor** | Humberto Sandmann<br>[:simple-github:](https://github.com/hsandmann){ target="_blank" title="GitHub: hsandmann" } [:material-email:](mailto:humbertors@insper.edu.br "humbertors@insper.edu.br") | Tiago Augusto Orcajo Demay Cordeiro<br>[:simple-github:](https://github.com/TiagoDemay){ target="_blank" title="GitHub: TiagoDemay" } [:material-email:](mailto:TiagoAODC@insper.edu.br "TiagoAODC@insper.edu.br") |
| **Student Assistant** | *TBD* | *TBD* |
| **Meetings** | Mon. 16:30–18:30<br>Wed. 16:30–18:30 | Mon. 14:15–16:15<br>Wed. 14:15–16:15 |
| **Office hours** | *TBD* | *TBD* |

## Students

The class lists of classes A and B will be published here.

## Grade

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

1. **Exercises** (individual): seven exercises — estimation, load-test report, cache & database, event-driven, Kubernetes autoscaling, playground design and design doc — each graded with a concept (A–I) and a rubric. Weights and rules are on the [exercises page](exercises/index.md).

1. **Quizzes**: three quizzes; the lowest is dropped and the grade is the average of the two best:

    $$
    \text{Quizzes} = \frac{\text{Q}_1 + \text{Q}_2 + \text{Q}_3 - \min(\text{Q}_1, \text{Q}_2, \text{Q}_3)}{2}
    $$

1. **Exams**: a midterm and a final exam, individual, covering the classes and the labs. Part of each exam is a short system-design question in the format of the [interview framework](classes/intro/interview-framework/index.md).

1. **Team project**: teams of **2 or 3 students** build, measure, break on purpose and defend one system, in nine milestones (design doc, core path, scale & cache, async & resilience, Kubernetes + CI/CD, load-test campaign, chaos game day, cost report, presentation). The team grade is the same for all members. Details on the [project page](exercises/project/index.md).

    !!! warning "Team registration"

        :fontawesome-regular-calendar: Deadline: end of **week 3** (date on the [planning page](planning.md#week-by-week)).

        :material-account-group: Teams from 2 up to 3 members, one GitHub repository per team, documentation on GitHub Pages.

!!! danger "ORAL EXAMINATION"

    **ALL GRADES** in this course are subject to an oral examination for validation. If the outcome of the oral examination is negative, that specific grade will be **ZEROED**.

!!! info "Use of AI tools"

    AI tools are allowed and are part of the course (classes 13 and 14 and lab 13 are about building with them). You are responsible for every line and every number you deliver; measurements must come from runs you did. The rules are on the [exercises page](exercises/index.md#use-of-ai-tools).

## Planning

The [planning page](planning.md) has the story of the course, the map of the classes and labs and the week-by-week plan.

## Calendar

The dates will be published when Insper's academic calendar for 2027.1 is out; until then the weeks of the [planning page](planning.md#week-by-week) are relative.

## Repositories

Course repository (code of the labs and starters): [repo-classes/pma271](https://github.com/repo-classes/pma271){:target="_blank"} *(to be published)*.
