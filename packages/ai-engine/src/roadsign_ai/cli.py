import argparse
from importlib.metadata import version


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="roadsign-ai",
        description="RoadSign AI research scaffold; no detector is implemented yet.",
    )
    parser.add_argument("--version", action="version", version=version("roadsign-ai"))
    parser.parse_args(argv)
    parser.print_help()
    return 0
