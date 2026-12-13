#!/bin/bash
# usage: run.sh script.py 'json'
/tmp/bv/bin/python -c "
import bpy,sys
sys.argv=['x',sys.argv[-1]]
exec(open('$1').read())" "$2"
