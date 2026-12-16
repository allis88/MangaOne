using System.Security.Cryptography;
using System.Text;

namespace MangaOne.Core;

// Time-based one-time passwords (RFC 6238) — the 6-digit codes that apps like
// Google Authenticator and Microsoft Authenticator show. A new code every 30 seconds.
public static class Totp
{
    private const int StepSeconds = 30;
    private const int Digits = 6;
    private const string Base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    // A random 160-bit secret, written in Base32 so it can be typed into an app.
    public static string GenerateSecret() => Base32Encode(RandomNumberGenerator.GetBytes(20));

    public static long StepAt(DateTimeOffset time) => time.ToUnixTimeSeconds() / StepSeconds;

    public static string CodeAt(string secret, long step)
    {
        Span<byte> counter = stackalloc byte[8];
        for (var i = 7; i >= 0; i--)
        {
            counter[i] = (byte)(step & 0xFF);
            step >>= 8;
        }

        var hash = HMACSHA1.HashData(Base32Decode(secret), counter);
        var offset = hash[^1] & 0x0F;
        var binary = ((hash[offset] & 0x7F) << 24) | (hash[offset + 1] << 16) | (hash[offset + 2] << 8) | hash[offset + 3];
        return (binary % 1_000_000).ToString().PadLeft(Digits, '0');
    }

    // Checks the code for the current 30-second window and one window before/after (clock drift).
    // Returns the matching step, or null. Steps at or before lastUsedStep are rejected so a code can't be reused.
    public static long? Verify(string secret, string? code, DateTimeOffset now, long lastUsedStep)
    {
        var cleaned = new string((code ?? "").Where(char.IsDigit).ToArray());
        if (cleaned.Length != Digits) return null;

        var current = StepAt(now);
        for (var step = current - 1; step <= current + 1; step++)
        {
            if (step <= lastUsedStep) continue;
            var expected = Encoding.ASCII.GetBytes(CodeAt(secret, step));
            if (CryptographicOperations.FixedTimeEquals(expected, Encoding.ASCII.GetBytes(cleaned)))
                return step;
        }
        return null;
    }

    // The link inside the QR code that authenticator apps understand.
    public static string OtpAuthUri(string secret, string username, string issuer = "MangaReader")
        => $"otpauth://totp/{Uri.EscapeDataString(issuer)}:{Uri.EscapeDataString(username)}" +
           $"?secret={secret}&issuer={Uri.EscapeDataString(issuer)}&digits={Digits}&period={StepSeconds}";

    private static string Base32Encode(byte[] data)
    {
        var output = new StringBuilder();
        int buffer = 0, bitsLeft = 0;
        foreach (var b in data)
        {
            buffer = (buffer << 8) | b;
            bitsLeft += 8;
            while (bitsLeft >= 5)
            {
                output.Append(Base32Alphabet[(buffer >> (bitsLeft - 5)) & 31]);
                bitsLeft -= 5;
            }
        }
        if (bitsLeft > 0) output.Append(Base32Alphabet[(buffer << (5 - bitsLeft)) & 31]);
        return output.ToString();
    }

    private static byte[] Base32Decode(string text)
    {
        var bytes = new List<byte>();
        int buffer = 0, bitsLeft = 0;
        foreach (var c in text.ToUpperInvariant())
        {
            var value = Base32Alphabet.IndexOf(c);
            if (value < 0) continue;   // skip spaces/padding
            buffer = (buffer << 5) | value;
            bitsLeft += 5;
            if (bitsLeft >= 8)
            {
                bytes.Add((byte)((buffer >> (bitsLeft - 8)) & 0xFF));
                bitsLeft -= 8;
            }
        }
        return bytes.ToArray();
    }
}
