#!/usr/bin/env python3
"""Derive the ARM Pico 2 relocatable runtime from a completed native SDK build.
Adapted from the pinned RISC-V Assembly Lab runtime preparation script.
"""
from pathlib import Path
import argparse, re, shlex, subprocess

def linker_script(path, search):
    def include(match):
        name = match[1]
        file = next((folder / name for folder in search if (folder / name).is_file()), None)
        if file is None:
            raise ValueError(f"Cannot find linker include {name}")
        return linker_script(file, search)
    return re.sub(r'^\s*INCLUDE\s+"?([^"\s]+)"?[^\S\n]*$', include,
                  path.read_text(), flags=re.MULTILINE)

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("build",type=Path)
parser.add_argument("output",type=Path)
args=parser.parse_args()
build, output=args.build.resolve(),args.output.resolve()
output.mkdir(parents=True,exist_ok=True)
driver,*options=shlex.split((build/"CMakeFiles/arm_physical_candidate.dir/link.txt").read_text())
if not Path(driver).name.startswith("arm-none-eabi-") or "-mcmse" not in options:
    raise ValueError("Require native RP2350 secure ARM SDK reference build")
trace=subprocess.run([driver,"-###",*options],cwd=build,check=True,capture_output=True,text=True).stderr
link=shlex.split(next(line for line in trace.splitlines() if "/collect2 " in line))
objects=[arg for arg in link if arg.endswith(".o") and not arg.endswith("/program.S.o")]
wrappers=[arg for arg in link if arg.startswith("--wrap=")]
search=[build / arg[2:] for arg in link if arg.startswith("-L")]
libraries=link[link.index("-lstdc++"):link.index("-T")]
ld=subprocess.check_output([driver,"-print-prog-name=ld"],text=True).strip()
subprocess.run([ld,"-marmelf","-r","--strip-debug",*[f"-L{folder}" for folder in search],
                *wrappers,*objects,*libraries,"-o",output/"runtime.o"],cwd=build,check=True)
memory=next(arg.split("=",1)[1] for arg in link if arg.startswith("--script="))
layout=link[link.index("-T")+1]
(output/"runtime.ld").write_text("\n".join(linker_script(build/name,search) for name in (memory,layout)))
