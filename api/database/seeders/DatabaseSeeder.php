<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\PetLetter;
use App\Models\PetNeed;
use App\Models\TemporaryHome;
use App\Models\TimelinePost;
use App\Models\TransparencyRecord;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // These accounts have a known password.
        throw_if(app()->isProduction(), RuntimeException::class, 'The demo data cannot be used in production.');

        $admin = User::forceCreate([
            'name' => 'Admin PetGuardian',
            'email' => 'admin@petguardian.local',
            'email_verified_at' => now(),
            'password' => Hash::make('password'),
            'role' => UserRole::ADMIN,
            'city' => 'Curitiba',
            'state' => 'PR',
            'verified_at' => now(),
            'trust_score' => 100,
        ]);

        $ongUser = User::forceCreate([
            'name' => 'Vivian Souza',
            'email' => 'ong@petguardian.local',
            'email_verified_at' => now(),
            'password' => Hash::make('password'),
            'role' => UserRole::ONG,
            'city' => 'Curitiba',
            'state' => 'PR',
            'verified_at' => now(),
            'trust_score' => 86,
        ]);

        $homeUser = User::forceCreate([
            'name' => 'Marina Rocha',
            'email' => 'lar@petguardian.local',
            'email_verified_at' => now(),
            'password' => Hash::make('password'),
            'role' => UserRole::TEMPORARY_HOME,
            'city' => 'Joinville',
            'state' => 'SC',
            'verified_at' => now(),
            'trust_score' => 74,
        ]);

        User::forceCreate([
            'name' => 'Lucas Pawdrinho',
            'email' => 'user@petguardian.local',
            'email_verified_at' => now(),
            'password' => Hash::make('password'),
            'role' => UserRole::USER,
            'city' => 'São Paulo',
            'state' => 'SP',
            'trust_score' => 20,
        ]);

        $ongs = collect([
            ['name' => 'Patinhas do Vale', 'slug' => 'patinhas-do-vale', 'city' => 'Curitiba', 'state' => 'PR'],
            ['name' => 'Casa Miaudota', 'slug' => 'casa-miaudota', 'city' => 'São Paulo', 'state' => 'SP'],
            ['name' => 'Abrigo Esperança Animal', 'slug' => 'abrigo-esperanca-animal', 'city' => 'Florianópolis', 'state' => 'SC'],
        ])->map(fn (array $item) => Organization::create($item + [
            'user_id' => $ongUser->id,
            'description' => 'Organização verificada com histórico público de cuidado e prestação de contas.',
            'email' => 'contato@petguardian.local',
            'verified' => true,
            'trust_score' => 85,
            'transparency_score' => 78,
        ]));

        $homes = collect([
            ['description' => 'Lar temporário para recuperação pós-cirurgica.', 'capacity' => 4, 'available_slots' => 1, 'city' => 'Joinville', 'state' => 'SC'],
            ['description' => 'Lar temporário com foco em filhotes resgatados.', 'capacity' => 3, 'available_slots' => 2, 'city' => 'Curitiba', 'state' => 'PR'],
        ])->map(fn (array $item) => TemporaryHome::create($item + [
            'user_id' => $homeUser->id,
            'verified' => true,
            'trust_score' => 72,
        ]));

        $pets = collect([
            ['name' => 'Thor', 'slug' => 'thor', 'species' => 'dog', 'gender' => 'male', 'age' => '3 anos', 'size' => 'medium', 'urgency_level' => 'HIGH'],
            ['name' => 'Luna', 'slug' => 'luna', 'species' => 'cat', 'gender' => 'female', 'age' => '1 ano', 'size' => 'small', 'urgency_level' => 'MEDIUM'],
            ['name' => 'Mel', 'slug' => 'mel', 'species' => 'dog', 'gender' => 'female', 'age' => '6 meses', 'size' => 'small', 'urgency_level' => 'CRITICAL'],
            ['name' => 'Bento', 'slug' => 'bento', 'species' => 'dog', 'gender' => 'male', 'age' => '8 anos', 'size' => 'large', 'urgency_level' => 'MEDIUM'],
            ['name' => 'Nina', 'slug' => 'nina', 'species' => 'cat', 'gender' => 'female', 'age' => '2 anos', 'size' => 'small', 'urgency_level' => 'LOW'],
            ['name' => 'Fred', 'slug' => 'fred', 'species' => 'dog', 'gender' => 'male', 'age' => '5 anos', 'size' => 'medium', 'urgency_level' => 'HIGH'],
            ['name' => 'Amora', 'slug' => 'amora', 'species' => 'cat', 'gender' => 'female', 'age' => '4 meses', 'size' => 'small', 'urgency_level' => 'MEDIUM'],
            ['name' => 'Zeca', 'slug' => 'zeca', 'species' => 'dog', 'gender' => 'male', 'age' => '10 anos', 'size' => 'medium', 'urgency_level' => 'CRITICAL'],
            ['name' => 'Pipoca', 'slug' => 'pipoca', 'species' => 'rabbit', 'gender' => 'female', 'age' => '1 ano', 'size' => 'small', 'urgency_level' => 'LOW'],
            ['name' => 'Kiko', 'slug' => 'kiko', 'species' => 'bird', 'species_name' => 'Calopsita', 'gender' => 'unknown', 'age' => '2 anos', 'size' => 'small', 'urgency_level' => 'MEDIUM'],
            ['name' => 'Tuga', 'slug' => 'tuga', 'species' => 'reptile', 'species_name' => 'Jabuti', 'wild' => true, 'gender' => 'unknown', 'age' => 'Cerca de 20 anos', 'size' => 'medium', 'urgency_level' => 'HIGH'],
        ])->map(function (array $item, int $index) use ($ongs, $homes): Pet {
            return Pet::create($item + [
                'organization_id' => $ongs[$index % $ongs->count()]->id,
                'temporary_home_id' => $homes[$index % $homes->count()]->id,
                'status' => 'AVAILABLE',
                'story' => "História de {$item['name']} acompanhada pela rede PetGuardian.",
                'rescue_story' => "{$item['name']} foi resgatado e agora recebe cuidado com transparência.",
                'avatar' => "/images/pets/{$item['slug']}.jpg",
                'city' => $ongs[$index % $ongs->count()]->city,
                'state' => $ongs[$index % $ongs->count()]->state,
                'verified' => true,
            ]);
        });

        foreach (range(1, 10) as $index) {
            PetNeed::create([
                'pet_id' => $pets[($index - 1) % $pets->count()]->id,
                'title' => "Necessidade {$index}",
                'description' => 'Cuidado rastreável vinculado ao pet e a uma prestação futura.',
                'type' => $index % 2 === 0 ? 'food' : 'medical',
                'goal_amount' => 100 + ($index * 35),
                'current_amount' => 20 * $index,
                'urgency_level' => $index % 3 === 0 ? 'HIGH' : 'MEDIUM',
                'status' => 'OPEN',
                'proof_required' => true,
            ]);

            TimelinePost::create([
                'pet_id' => $pets[($index - 1) % $pets->count()]->id,
                'user_id' => $admin->id,
                'title' => "Atualização {$index}",
                'content' => 'Registro público para Pawdrinhos acompanharem a evolução do pet.',
                'type' => 'UPDATE',
            ]);
        }

        foreach (range(1, 6) as $index) {
            PetLetter::create([
                'pet_id' => $pets[($index - 1) % $pets->count()]->id,
                'title' => "Cartinha {$index}",
                'content' => 'Obrigado por acompanhar minha jornada. Cada gesto ajuda meu cuidado.',
                'generated_by_ai' => false,
            ]);
        }

        foreach (range(1, 5) as $index) {
            TransparencyRecord::create([
                'organization_id' => $ongs[($index - 1) % $ongs->count()]->id,
                'pet_need_id' => PetNeed::query()->inRandomOrder()->value('id'),
                'title' => "Registro de transparência {$index}",
                'description' => 'Lançamento público de uso do recurso recebido.',
                'amount' => 80 + ($index * 45),
                'proof_file' => null,
            ]);
        }

        $pawdrinho = User::query()->where('email', 'user@petguardian.local')->first();

        if ($pawdrinho) {
            $followIds = array_values(array_filter([
                $pets->firstWhere('slug', 'luna')?->id,
                $pets->firstWhere('slug', 'nina')?->id,
                $pets->firstWhere('slug', 'cacau')?->id,
            ]));

            $pawdrinho->followedPets()->sync($followIds);
        }
    }
}
