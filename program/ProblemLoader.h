#pragma once

#include "Graph.h"
#include <istream>
#include <memory>
#include <string>
#include <utility>
#include <vector>

struct ParsedInput
{
	int vertex_count = 0;
	int declared_edge_count = -1;
	std::vector<std::pair<int, int>> edges;
	bool dimacs = false;
};

std::unique_ptr<Graph> Load(const std::string& file_path);
ParsedInput ParseInput(std::istream& input, const std::string& file_path);