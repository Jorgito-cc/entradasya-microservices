namespace EntradasYa.Orders.Infrastructure;
public static class EnvironmentFile
{
    public static void Load(string path)
    {
        if (!File.Exists(path)) return;
        foreach (var line in File.ReadAllLines(path))
        {
            var value = line.Trim();
            if (value.Length == 0 || value.StartsWith('#') || !value.Contains('=')) continue;
            var separator = value.IndexOf('='); var key = value[..separator].Trim();
            if (Environment.GetEnvironmentVariable(key) is null)
                Environment.SetEnvironmentVariable(key, value[(separator + 1)..].Trim().Trim('"', '\''));
        }
    }
}
