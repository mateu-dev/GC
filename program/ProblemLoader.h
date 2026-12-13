#pragma once

#include <utility>
#include <vector>

struct ParsedInput
{
	int vertex_count = 0;
	int declared_edge_count = -1;
	std::vector<std::pair<int, int>> edges;
	bool dimacs = false;
};