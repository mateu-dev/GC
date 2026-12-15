#pragma once

#include "IInterchangeable.h"

#include <cerrno>
#include <charconv>
#include <cstdlib>
#include <functional>
#include <memory>
#include <stdexcept>
#include <string>
#include <string_view>
#include <tuple>
#include <type_traits>
#include <utility>
#include <vector>

class RegistryError : public std::runtime_error {
public:
	explicit RegistryError(const std::string& message) : std::runtime_error(message) {}
};

struct RegistryParameterInfo {
	std::string name;
	std::string type;
};

struct RegistryEntryInfo {
	std::string name;
	std::vector<RegistryParameterInfo> parameters;
};

namespace registry_detail {

template<typename T>
using RemoveCvRef = std::remove_cv_t<std::remove_reference_t<T>>;

template<typename T>
inline constexpr bool dependent_false = false;

template<typename T>
constexpr const char* TypeName() {
	using Value = RemoveCvRef<T>;
	if constexpr (std::is_same_v<Value, int>) return "int";
	if constexpr (std::is_same_v<Value, unsigned int>) return "unsigned int";
	if constexpr (std::is_same_v<Value, long long>) return "long long";
	if constexpr (std::is_same_v<Value, float>) return "float";
	if constexpr (std::is_same_v<Value, double>) return "double";
	if constexpr (std::is_same_v<Value, bool>) return "bool";
	if constexpr (std::is_same_v<Value, std::string>) return "string";
	return "unsupported";
}

template<typename T>
inline constexpr bool IsSupported =
	std::is_same_v<RemoveCvRef<T>, int> ||
	std::is_same_v<RemoveCvRef<T>, unsigned int> ||
	std::is_same_v<RemoveCvRef<T>, long long> ||
	std::is_same_v<RemoveCvRef<T>, float> ||
	std::is_same_v<RemoveCvRef<T>, double> ||
	std::is_same_v<RemoveCvRef<T>, bool> ||
	std::is_same_v<RemoveCvRef<T>, std::string>;

template<typename T>
T ParseValue(std::string_view text, std::string_view parameter_name) {
	using Value = RemoveCvRef<T>;
	if constexpr (std::is_same_v<Value, std::string>) {
		return std::string(text);
	}
	else if constexpr (std::is_same_v<Value, bool>) {
		if (text == "true" || text == "1") return true;
		if (text == "false" || text == "0") return false;
	}
	else if constexpr (std::is_integral_v<Value>) {
		Value value{};
		auto result = std::from_chars(text.data(), text.data() + text.size(), value);
		if (result.ec == std::errc{} && result.ptr == text.data() + text.size()) return value;
	}
	else if constexpr (std::is_same_v<Value, float> || std::is_same_v<Value, double>) {
		std::string input(text);
		char* end = nullptr;
		errno = 0;
		if constexpr (std::is_same_v<Value, float>) {
			float value = std::strtof(input.c_str(), &end);
			if (end == input.c_str() + input.size() && errno == 0) return value;
		}
		else {
			double value = std::strtod(input.c_str(), &end);
			if (end == input.c_str() + input.size() && errno == 0) return value;
		}
	}
	else {
		static_assert(dependent_false<Value>, "Registry parameter type is not supported");
	}

	throw RegistryError("Invalid value '" + std::string(text) + "' for parameter '" +
		std::string(parameter_name) + "' (expected " + TypeName<Value>() + ")");
}

template<typename... ParameterTypes, std::size_t... Indices>
std::tuple<ParameterTypes...> ParseTuple(
	const std::vector<std::string>& arguments,
	const std::vector<std::string>& parameter_names,
	std::index_sequence<Indices...>) {
	return std::tuple<ParameterTypes...>{
		ParseValue<ParameterTypes>(arguments[Indices], parameter_names[Indices])...};
}

template<typename Implementation, typename... ParameterTypes, std::size_t... Indices>
std::unique_ptr<Implementation> Construct(
	const std::vector<std::string>& arguments,
	const std::vector<std::string>& parameter_names,
	std::index_sequence<Indices...>) {
	const auto values = ParseTuple<ParameterTypes...>(arguments, parameter_names,
		std::index_sequence<Indices...>{});
	return std::make_unique<Implementation>(std::get<Indices>(values)...);
}

template<typename... ParameterTypes>
std::vector<RegistryParameterInfo> MakeParameterInfo(const std::vector<std::string>& names) {
	std::vector<RegistryParameterInfo> parameters;
	parameters.reserve(sizeof...(ParameterTypes));
	std::size_t index = 0;
	(parameters.push_back({ names[index++], TypeName<ParameterTypes>() }), ...);
	return parameters;
}

} // namespace registry_detail

template<typename Base>
class Registry {
	using Factory = std::function<std::unique_ptr<Base>(const std::vector<std::string>&)>;

	struct Entry {
		Factory factory;
		RegistryEntryInfo info;
	};

	std::vector<std::pair<std::string, Entry>> entries;

	Entry* Find(std::string_view name) {
		for (auto& entry : entries) {
			if (entry.first == name) return &entry.second;
		}
		return nullptr;
	}

	const Entry* Find(std::string_view name) const {
		for (const auto& entry : entries) {
			if (entry.first == name) return &entry.second;
		}
		return nullptr;
	}

public:
	static_assert(std::has_virtual_destructor_v<Base>,
		"Registry base types must have a virtual destructor");

	template<typename Implementation, typename... ParameterTypes>
	void Register(const std::string& name, const std::vector<std::string>& parameter_names) {
		static_assert(std::is_base_of_v<Base, Implementation>,
			"Registered implementations must derive from the registry base type");
		static_assert(std::is_constructible_v<Implementation, ParameterTypes...>,
			"Registered parameter types must match an implementation constructor");
		static_assert((registry_detail::IsSupported<ParameterTypes> && ...),
			"Registry parameter type is not supported");

		if (name.empty()) throw RegistryError("Registration name cannot be empty");
		if (parameter_names.size() != sizeof...(ParameterTypes)) {
			throw RegistryError("Registration '" + name + "' expects " +
				std::to_string(sizeof...(ParameterTypes)) + " parameter name(s), but received " +
				std::to_string(parameter_names.size()));
		}
		if (Has(name)) throw RegistryError("Registration name already exists: '" + name + "'");

		Entry entry;
		entry.info.name = name;
		entry.info.parameters = registry_detail::MakeParameterInfo<ParameterTypes...>(parameter_names);
		entry.factory = [name, parameter_names](const std::vector<std::string>& arguments) {
			if (arguments.size() != sizeof...(ParameterTypes)) {
				throw RegistryError("Implementation '" + name + "' expects " +
					std::to_string(sizeof...(ParameterTypes)) + " argument(s), but received " +
					std::to_string(arguments.size()));
			}
			return std::unique_ptr<Base>(registry_detail::Construct<Implementation, ParameterTypes...>(
				arguments, parameter_names, std::index_sequence_for<ParameterTypes...>{}));
		};
		entries.emplace_back(name, std::move(entry));
	}

	bool Has(std::string_view name) const { return Find(name) != nullptr; }

	std::unique_ptr<Base> Create(std::string_view name,
		const std::vector<std::string>& arguments = {}) const {
		const Entry* entry = Find(name);
		if (entry == nullptr) {
			throw RegistryError("Unknown registration: '" + std::string(name) + "'");
		}
		return entry->factory(arguments);
	}

	std::unique_ptr<Base> Create(std::string_view name,
		const std::vector<std::string>& arguments, std::size_t& consumed) const {
		const Entry* entry = Find(name);
		if (entry == nullptr) {
			throw RegistryError("Unknown registration: '" + std::string(name) + "'");
		}

		const std::size_t parameter_count = entry->info.parameters.size();
		if (arguments.size() < parameter_count) {
			throw RegistryError("Implementation '" + std::string(name) + "' expects " +
				std::to_string(parameter_count) + " argument(s), but only " +
				std::to_string(arguments.size()) + " remain");
		}

		consumed = parameter_count;
		std::vector<std::string> own_arguments(arguments.begin(),
			arguments.begin() + static_cast<std::ptrdiff_t>(parameter_count));
		return entry->factory(own_arguments);
	}

	std::vector<RegistryEntryInfo> GetRegistrations() const {
		std::vector<RegistryEntryInfo> result;
		result.reserve(entries.size());
		for (const auto& entry : entries) result.push_back(entry.second.info);
		return result;
	}
};
