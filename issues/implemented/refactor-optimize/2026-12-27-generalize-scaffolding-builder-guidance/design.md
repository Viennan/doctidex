# Solution design

The bundled guidance has three levels. The Skill entry routes a task. The
scaffolding workflow helps an agent create or revise local instructions. The
[scaffolding model](../../../../docs/design/scaffolding.md) defines scope,
instruction placement, Skill discovery, terminology, and maintenance authority.

The builder template adapts the repository builder's hierarchy, Skill design,
trigger guidance, terminology, and evidence-led review. It expresses those
practices using a consumer workspace's managed scope, reserved prefix, language,
and authorization. The template works as a local Skill after adaptation. Its
maintenance rules remain usable without the source repository.

Local guides and Skills link to the installed `doctidex` Skill or a relevant
bundled page and heading for product meanings and behavior. Adopted links are
relative to the guide or Skill that uses them and point to the actual
installation. The local text owns when and why a workflow applies there. The
installed guidance owns the Doctidex model, CLI behavior, and reference
semantics. A copied template uses instructions for forming those links so it
does not depend on its original directory layout.

Review the template against its source practices, trace a scoped trigger and
a reference-related local instruction, and run package acceptance to check
the installed navigation and document anchors.
