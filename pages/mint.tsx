import { useState } from "react";

export default function MintPage() {
  const [baseName, setBaseName] = useState("");
  const [description, setDescription] = useState("");
  const [editionTotal, setEditionTotal] = useState(9);
  const [result, setResult] = useState<string[] | null>(null);

  async function handleMint(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/mint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseName,
        description,
        editionTotal,
        collectionAddress: "COLLECTION_PUBKEY_HERE",
        creators: [{ address: "YOUR_WALLET", share: 100 }],
      }),
    });
    const data = await res.json();
    setResult(data.mintAddresses || null);
  }

  return (
    <div style={{ padding: 24 }}>
      <h1>Mint Limited Edition WCS Video NFT</h1>
      <form onSubmit={handleMint}>
        <div>
          <label>Base Name</label>
          <input value={baseName} onChange={e => setBaseName(e.target.value)} />
        </div>
        <div>
          <label>Description</label>
          <textarea value={description} onChange={e => setDescription(e.target.value)} />
        </div>
        <div>
          <label>Edition Total</label>
          <input
            type="number"
            value={editionTotal}
            onChange={e => setEditionTotal(parseInt(e.target.value))}
          />
        </div>
        <button type="submit">Mint</button>
      </form>

      {result && (
        <div>
          <h2>Minted NFTs</h2>
          <ul>
            {result.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
